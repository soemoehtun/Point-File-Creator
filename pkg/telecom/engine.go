package telecom

import (
	"archive/zip"
	"bytes"
	"encoding/base64"
	"fmt"
	"math"
	"sort"
)

// Replace Google's automatic title and directions with the formatted description.
const earthBalloonStyle = `<BalloonStyle><bgColor>ffffffff</bgColor><textColor>ff000000</textColor><text><![CDATA[$[description]]]></text></BalloonStyle>`
const earthEmptySnippet = `<Snippet maxLines="0"></Snippet>`

// Coord represents a [lat, lon] pair
type Coord [2]float64

// KMZSiteItem represents site placemark data
type KMZSiteItem struct {
	Name        string   `json:"name"`
	Lat         float64  `json:"lat"`
	Lon         float64  `json:"lon"`
	IconURL     string   `json:"iconUrl"`
	IconColor   string   `json:"iconColor"`
	Centered    bool     `json:"centered,omitempty"`
	Opacity     *float64 `json:"opacity,omitempty"`
	Scale       float64  `json:"scale"`
	Description string   `json:"description"`
}

// KMZSectorItem represents sector beam placemark data
type KMZSectorItem struct {
	Name        string  `json:"name"`
	Lat         float64 `json:"lat"`
	Lon         float64 `json:"lon"`
	Az          float64 `json:"az"`
	Bw          float64 `json:"bw"`
	Radius      float64 `json:"rad"`
	HexColor    string  `json:"hexColor"`
	Opacity     int     `json:"opacity"`
	Description string  `json:"description"`
}

// KMZPayload is the input to BuildKMZ
type KMZPayload struct {
	DocName    string            `json:"docName"`
	Sites      []KMZSiteItem     `json:"sites"`
	Sectors    []KMZSectorItem   `json:"sectors"`
	IconAssets map[string]string `json:"iconAssets,omitempty"`
	SiteLabels bool              `json:"siteLabels"`
	CellLabels bool              `json:"cellLabels"`
}

// CalculateSectorPolygon computes sector arc polygon points
func CalculateSectorPolygon(lat, lon, az, bw, rad float64) []Coord {
	segments := 20
	halfBw := bw / 2.0
	latDegm := 111320.0
	lonDegm := 111320.0 * math.Cos(lat*(math.Pi/180.0))
	if lonDegm == 0 {
		lonDegm = 111320.0
	}

	coords := make([]Coord, 0, segments+2)
	coords = append(coords, Coord{lat, lon})

	for i := 0; i <= segments; i++ {
		ang := (az - halfBw) + (bw * (float64(i) / float64(segments)))
		mathAng := (90.0 - ang) * (math.Pi / 180.0)
		dLon := (math.Cos(mathAng) * rad) / lonDegm
		dLat := (math.Sin(mathAng) * rad) / latDegm
		coords = append(coords, Coord{lat + dLat, lon + dLon})
	}
	coords = append(coords, Coord{lat, lon})
	return coords
}

// HexToKmlColor converts hex #RRGGBB and opacity (0-100) to KML AABBGGRR format
func HexToKmlColor(hex string, opacity int) string {
	if len(hex) > 0 && hex[0] == '#' {
		hex = hex[1:]
	}
	if len(hex) == 3 {
		hex = fmt.Sprintf("%c%c%c%c%c%c", hex[0], hex[0], hex[1], hex[1], hex[2], hex[2])
	}
	if len(hex) != 6 {
		hex = "0EA5E9"
	}
	alpha := int(math.Round((float64(opacity) / 100.0) * 255.0))
	if alpha < 0 {
		alpha = 0
	} else if alpha > 255 {
		alpha = 255
	}
	return fmt.Sprintf("%02X%s%s%s", alpha, hex[4:6], hex[2:4], hex[0:2])
}

// EscapeXML escapes XML special characters
func EscapeXML(s string) string {
	var buf bytes.Buffer
	for _, r := range s {
		switch r {
		case '&':
			buf.WriteString("&amp;")
		case '<':
			buf.WriteString("&lt;")
		case '>':
			buf.WriteString("&gt;")
		case '"':
			buf.WriteString("&quot;")
		case '\'':
			buf.WriteString("&apos;")
		default:
			buf.WriteRune(r)
		}
	}
	return buf.String()
}

// BuildKMZ creates an in-memory zip archive containing doc.kml
func BuildKMZ(payload KMZPayload) ([]byte, error) {
	docName := payload.DocName
	if docName == "" {
		docName = "Engineering Parameter Export"
	}

	var kml bytes.Buffer
	kml.WriteString(`<?xml version="1.0" encoding="UTF-8"?>`)
	kml.WriteString("\n")
	kml.WriteString(`<kml xmlns="http://www.opengis.net/kml/2.2"><Document>`)
	fmt.Fprintf(&kml, "<name>%s</name>", EscapeXML(docName))

	// Sites folder
	kml.WriteString("<Folder><name>Sites</name>")
	for i, site := range payload.Sites {
		styleID := fmt.Sprintf("site_style_%d", i)
		scale := site.Scale
		if scale <= 0 {
			scale = 1.0
		}
		iconURL := site.IconURL
		if iconURL == "" {
			iconURL = "https://www.google.com/mapfiles/kml/paddle/grn-blank.png"
		}
		iconOpacity := 100.0
		if site.Opacity != nil {
			iconOpacity = *site.Opacity
		}
		iconColor := HexToKmlColor(site.IconColor, int(iconOpacity))
		hotSpot := ""
		if site.Centered {
			hotSpot = `<hotSpot x="0.5" y="0.5" xunits="fraction" yunits="fraction"/>`
		}

		labelScale := "0"
		if payload.SiteLabels {
			labelScale = "0.55"
		}
		fmt.Fprintf(&kml, `<Style id="%s"><IconStyle><color>%s</color><scale>%.2f</scale><Icon><href>%s</href></Icon>%s</IconStyle><LabelStyle><scale>%s</scale></LabelStyle>%s</Style>`,
			styleID, iconColor, scale, EscapeXML(iconURL), hotSpot, labelScale, earthBalloonStyle)

		fmt.Fprintf(&kml, `<Placemark><name>%s</name>%s<description><![CDATA[%s]]></description><styleUrl>#%s</styleUrl><Point><coordinates>%.6f,%.6f,0</coordinates></Point></Placemark>`,
			EscapeXML(site.Name), earthEmptySnippet, site.Description, styleID, site.Lon, site.Lat)
	}
	kml.WriteString("</Folder>")

	// Sectors folder
	kml.WriteString("<Folder><name>Sectors</name>")
	// Sort a copy so caller data retains its original order.
	sectors := append([]KMZSectorItem(nil), payload.Sectors...)
	sort.SliceStable(sectors, func(i, j int) bool { return sectors[i].Radius > sectors[j].Radius })
	for _, sec := range sectors {
		kmlColor := HexToKmlColor(sec.HexColor, sec.Opacity)
		polyCoords := CalculateSectorPolygon(sec.Lat, sec.Lon, sec.Az, sec.Bw, sec.Radius)

		var coordsStr bytes.Buffer
		for j, c := range polyCoords {
			if j > 0 {
				coordsStr.WriteByte(' ')
			}
			fmt.Fprintf(&coordsStr, "%.6f,%.6f,0", c[1], c[0])
		}

		polygon := fmt.Sprintf(`<Polygon><outerBoundaryIs><LinearRing><coordinates>%s</coordinates></LinearRing></outerBoundaryIs></Polygon>`, coordsStr.String())
		labelScale, geometry := "0", polygon
		if payload.CellLabels {
			labelScale = "0.8"
			middle := polyCoords[len(polyCoords)/2]
			labelLat := sec.Lat + (middle[0]-sec.Lat)*0.6
			labelLon := sec.Lon + (middle[1]-sec.Lon)*0.6
			geometry = fmt.Sprintf(`<MultiGeometry>%s<Point><coordinates>%.6f,%.6f,0</coordinates></Point></MultiGeometry>`, polygon, labelLon, labelLat)
		}
		fmt.Fprintf(&kml, `<Placemark><name>%s</name>%s<description><![CDATA[%s]]></description><Style><IconStyle><scale>0</scale></IconStyle><LabelStyle><scale>%s</scale></LabelStyle><LineStyle><width>0</width></LineStyle><PolyStyle><color>%s</color><colorMode>normal</colorMode><fill>1</fill><outline>0</outline></PolyStyle>%s</Style>%s</Placemark>`,
			EscapeXML(sec.Name), earthEmptySnippet, sec.Description, labelScale, kmlColor, earthBalloonStyle, geometry)
	}
	kml.WriteString("</Folder>")
	kml.WriteString("</Document></kml>")

	var zipBuf bytes.Buffer
	zipWriter := zip.NewWriter(&zipBuf)
	docFile, err := zipWriter.Create("doc.kml")
	if err != nil {
		return nil, fmt.Errorf("create doc.kml in zip: %w", err)
	}
	if _, err := docFile.Write(kml.Bytes()); err != nil {
		return nil, fmt.Errorf("write doc.kml to zip: %w", err)
	}
	for name, encoded := range payload.IconAssets {
		data, err := base64.StdEncoding.DecodeString(encoded)
		if err != nil {
			return nil, fmt.Errorf("decode icon asset: %w", err)
		}
		asset, err := zipWriter.Create(name)
		if err != nil {
			return nil, fmt.Errorf("create icon asset: %w", err)
		}
		if _, err = asset.Write(data); err != nil {
			return nil, fmt.Errorf("write icon asset: %w", err)
		}
	}
	if err := zipWriter.Close(); err != nil {
		return nil, fmt.Errorf("close zip: %w", err)
	}

	return zipBuf.Bytes(), nil
}
