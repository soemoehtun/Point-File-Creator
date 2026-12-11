package telecom

import (
	"archive/zip"
	"bytes"
	"encoding/xml"
	"io"
	"strings"
	"testing"
)

func TestCalculateSectorPolygon(t *testing.T) {
	lat := 16.8661
	lon := 96.1951
	azimuth := 60.0
	beamwidth := 65.0
	radius := 150.0

	coords := CalculateSectorPolygon(lat, lon, azimuth, beamwidth, radius)
	if len(coords) < 22 {
		t.Fatalf("expected at least 22 coordinates, got %d", len(coords))
	}

	// First and last points must close at site origin
	if coords[0][0] != lat || coords[0][1] != lon {
		t.Errorf("start point mismatch: got %v, expected [%f, %f]", coords[0], lat, lon)
	}
	lastIdx := len(coords) - 1
	if coords[lastIdx][0] != lat || coords[lastIdx][1] != lon {
		t.Errorf("end point mismatch: got %v, expected [%f, %f]", coords[lastIdx], lat, lon)
	}
}

func TestHexToKmlColor(t *testing.T) {
	// Red #FF0000 with 50% opacity -> 7F0000FF in KML (AABBGGRR)
	kmlColor := HexToKmlColor("#FF0000", 50)
	if !strings.HasSuffix(kmlColor, "0000FF") {
		t.Errorf("expected suffix 0000FF for red, got %s", kmlColor)
	}
}

func TestBuildKMZ(t *testing.T) {
	payload := KMZPayload{
		DocName: "Test Network",
		Sites: []KMZSiteItem{
			{
				Name:        "SITE_001",
				Lat:         16.8661,
				Lon:         96.1951,
				IconURL:     "paddle/grn-blank.png",
				Scale:       1.0,
				Description: "Site 001 details",
			},
		},
		Sectors: []KMZSectorItem{
			{
				Name:        "SEC_001_1",
				Lat:         16.8661,
				Lon:         96.1951,
				Az:          0.0,
				Bw:          65.0,
				Radius:      200.0,
				HexColor:    "#0ea5e9",
				Opacity:     60,
				Description: "Sector 1 details",
			},
		},
	}

	kmzBytes, err := BuildKMZ(payload)
	if err != nil {
		t.Fatalf("BuildKMZ error: %v", err)
	}

	if len(kmzBytes) == 0 {
		t.Fatalf("BuildKMZ returned empty byte slice")
	}

	// Verify valid zip structure
	zipReader, err := zip.NewReader(bytes.NewReader(kmzBytes), int64(len(kmzBytes)))
	if err != nil {
		t.Fatalf("Invalid zip archive: %v", err)
	}

	foundDoc := false
	for _, file := range zipReader.File {
		if file.Name == "doc.kml" {
			foundDoc = true
			rc, err := file.Open()
			if err != nil {
				t.Fatalf("Failed to open doc.kml in zip: %v", err)
			}
			content, _ := io.ReadAll(rc)
			rc.Close()

			str := string(content)
			if strings.Count(str, "<BalloonStyle>") != 2 {
				t.Error("Both site and sector styles must use the custom balloon layout")
			}
			if strings.Count(str, "<textColor>ff000000</textColor>") != 2 {
				t.Error("Site and sector balloons must use black text")
			}
			if strings.Count(str, "$[description]") != 2 || strings.Contains(str, "$[geDirections]") {
				t.Error("Balloon styles must show only the formatted description")
			}
			if strings.Count(str, `<Snippet maxLines="0"></Snippet>`) != 2 {
				t.Error("Both site and sector placemarks must hide Places-panel description previews")
			}
			if !strings.Contains(str, "<name>Test Network</name>") {
				t.Errorf("Missing doc name in KML: %s", str)
			}
			if !strings.Contains(str, "SITE_001") {
				t.Errorf("Missing site name in KML: %s", str)
			}
			if !strings.Contains(str, "SEC_001_1") {
				t.Errorf("Missing sector name in KML: %s", str)
			}
		}
	}

	if !foundDoc {
		t.Errorf("doc.kml not found inside KMZ zip")
	}
}

func TestKMZLabelVisibility(t *testing.T) {
	for _, siteLabels := range []bool{false, true} {
		for _, cellLabels := range []bool{false, true} {
			payload := KMZPayload{SiteLabels: siteLabels, CellLabels: cellLabels,
				Sites:   []KMZSiteItem{{Name: "TEST_SITE", Lat: 16, Lon: 96, Scale: 1}},
				Sectors: []KMZSectorItem{{Name: "TEST_CELL", Lat: 16, Lon: 96, Az: 120, Bw: 35, Radius: 120}},
			}
			archive, err := BuildKMZ(payload)
			if err != nil {
				t.Fatal(err)
			}
			reader, err := zip.NewReader(bytes.NewReader(archive), int64(len(archive)))
			if err != nil {
				t.Fatal(err)
			}
			stream, err := reader.File[0].Open()
			if err != nil {
				t.Fatal(err)
			}
			data, err := io.ReadAll(stream)
			stream.Close()
			if err != nil {
				t.Fatal(err)
			}
			kml := string(data)
			sitePart, sectorPart, found := strings.Cut(kml, "<Folder><name>Sectors</name>")
			if !found {
				t.Fatal("missing Sectors folder")
			}
			for _, part := range []struct {
				text         string
				visible      bool
				enabledScale string
			}{{sitePart, siteLabels, "0.55"}, {sectorPart, cellLabels, "0.8"}} {
				scale := "0"
				if part.visible {
					scale = part.enabledScale
				}
				if !strings.Contains(part.text, "<LabelStyle><scale>"+scale+"</scale></LabelStyle>") {
					t.Errorf("missing expected label scale %s", scale)
				}
			}
			if strings.Contains(sectorPart, "<MultiGeometry>") != cellLabels {
				t.Error("sector label point visibility does not match selection")
			}
			if !strings.Contains(sitePart, "<name>TEST_SITE</name>") || !strings.Contains(sectorPart, "<name>TEST_CELL</name>") {
				t.Error("placemark names must be retained in Places")
			}
		}
	}
}

func TestKMZMarkerOpacityAndCustomIcon(t *testing.T) {
	zero, half := 0.0, 50.0
	payload := KMZPayload{
		Sites: []KMZSiteItem{
			{Name: "Native", IconURL: "icons/custom-site.png", IconColor: "#ffffff", Scale: 1.1, Centered: true},
			{Name: "Hidden", IconColor: "#ffffff", Opacity: &zero},
			{Name: "Half", IconColor: "#ffffff", Opacity: &half},
		},
		IconAssets: map[string]string{"icons/custom-site.png": "aWNvbg=="},
	}
	archive, err := BuildKMZ(payload)
	if err != nil {
		t.Fatal(err)
	}
	reader, err := zip.NewReader(bytes.NewReader(archive), int64(len(archive)))
	if err != nil {
		t.Fatal(err)
	}
	entries := map[string]string{}
	for _, file := range reader.File {
		stream, err := file.Open()
		if err != nil {
			t.Fatal(err)
		}
		content, err := io.ReadAll(stream)
		stream.Close()
		if err != nil {
			t.Fatal(err)
		}
		entries[file.Name] = string(content)
	}
	if entries["icons/custom-site.png"] != "icon" {
		t.Fatal("custom icon bytes missing from KMZ")
	}
	for _, expected := range []string{"<color>ffffffff</color>", "<color>00ffffff</color>", "<color>80ffffff</color>", "<scale>1.10</scale>", "<href>icons/custom-site.png</href>", `<hotSpot x="0.5" y="0.5" xunits="fraction" yunits="fraction"/>`} {
		if !strings.Contains(strings.ToLower(entries["doc.kml"]), strings.ToLower(expected)) {
			t.Errorf("missing marker setting %s", expected)
		}
	}
}

func TestSectorFillOrderAndColors(t *testing.T) {
	payload := KMZPayload{Sectors: []KMZSectorItem{
		{Name: "medium", Lat: 16.8, Lon: 96.1, Radius: 200, Bw: 35, HexColor: "#0EA5E9", Opacity: 100},
		{Name: "short", Lat: 16.8, Lon: 96.1, Radius: 100, Bw: 35, HexColor: "#10B981", Opacity: 100},
		{Name: "large", Lat: 16.8, Lon: 96.1, Radius: 300, Bw: 35, HexColor: "#F59E0B", Opacity: 100},
	}}
	data, err := BuildKMZ(payload)
	if err != nil {
		t.Fatal(err)
	}
	reader, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil {
		t.Fatal(err)
	}
	for _, file := range reader.File {
		if file.Name != "doc.kml" {
			continue
		}
		stream, err := file.Open()
		if err != nil {
			t.Fatal(err)
		}
		var doc struct {
			Document struct {
				Folders []struct {
					Placemarks []struct {
						Name  string `xml:"name"`
						Style struct {
							Poly struct {
								Color   string `xml:"color"`
								Mode    string `xml:"colorMode"`
								Fill    int    `xml:"fill"`
								Outline int    `xml:"outline"`
							} `xml:"PolyStyle"`
						} `xml:"Style"`
					} `xml:"Placemark"`
				} `xml:"Folder"`
			} `xml:"Document"`
		}
		err = xml.NewDecoder(stream).Decode(&doc)
		stream.Close()
		if err != nil {
			t.Fatal(err)
		}
		sectors := doc.Document.Folders[1].Placemarks
		if len(sectors) != 3 {
			t.Fatalf("expected 3 sectors, got %d", len(sectors))
		}
		for i, expected := range []struct{ name, color string }{{"large", "FF0B9EF5"}, {"medium", "FFE9A50E"}, {"short", "FF81B910"}} {
			got := sectors[i]
			if got.Name != expected.name || strings.ToUpper(got.Style.Poly.Color) != expected.color || got.Style.Poly.Mode != "normal" || got.Style.Poly.Fill != 1 || got.Style.Poly.Outline != 0 {
				t.Errorf("unexpected sector output: %+v", got)
			}
		}
	}
	if payload.Sectors[0].Name != "medium" {
		t.Fatal("export changed the caller's sector order")
	}
}
