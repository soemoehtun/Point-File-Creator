//go:build js && wasm

package main

import (
	"encoding/json"
	"fmt"
	"syscall/js"

	"cell-parameter-kmz-creator/pkg/telecom"
)

// CalculateSectorPolygonJS wraps telecom.CalculateSectorPolygon for JS
func CalculateSectorPolygonJS(this js.Value, args []js.Value) any {
	if len(args) < 5 {
		return js.ValueOf(nil)
	}
	lat := args[0].Float()
	lon := args[1].Float()
	az := args[2].Float()
	bw := args[3].Float()
	rad := args[4].Float()

	coords := telecom.CalculateSectorPolygon(lat, lon, az, bw, rad)

	jsArray := js.Global().Get("Array").New(len(coords))
	for i, c := range coords {
		pt := js.Global().Get("Array").New(2)
		pt.SetIndex(0, c[0])
		pt.SetIndex(1, c[1])
		jsArray.SetIndex(i, pt)
	}
	return jsArray
}

// GenerateKMZ wraps telecom.BuildKMZ for JS
func GenerateKMZ(this js.Value, args []js.Value) any {
	if len(args) < 1 {
		return js.ValueOf(nil)
	}

	payloadJSON := args[0].String()
	var payload telecom.KMZPayload
	if err := json.Unmarshal([]byte(payloadJSON), &payload); err != nil {
		fmt.Printf("Go WASM Error parsing payload: %v\n", err)
		return js.ValueOf(nil)
	}

	zipBytes, err := telecom.BuildKMZ(payload)
	if err != nil {
		fmt.Printf("Go WASM Error building KMZ: %v\n", err)
		return js.ValueOf(nil)
	}

	uint8Array := js.Global().Get("Uint8Array").New(len(zipBytes))
	js.CopyBytesToJS(uint8Array, zipBytes)
	return uint8Array
}

func main() {
	c := make(chan struct{}, 0)

	js.Global().Set("GoWasm_CalculateSectorPolygon", js.FuncOf(CalculateSectorPolygonJS))
	js.Global().Set("GoWasm_GenerateKMZ", js.FuncOf(GenerateKMZ))
	js.Global().Set("GoWasm_Ready", js.ValueOf(true))
	js.Global().Set("GoWasm_SectorStyleVersion", js.ValueOf(1))
	js.Global().Set("GoWasm_CenteredIcons", js.ValueOf(true))
	js.Global().Set("GoWasm_EmptySnippets", js.ValueOf(true))
	js.Global().Set("GoWasm_LabelVisibility", js.ValueOf(true))

	fmt.Println("🚀 Go WebAssembly Telecom Engine loaded successfully!")
	<-c
}
