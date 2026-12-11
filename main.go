package main

import (
	"embed"
	"fmt"
	"io/fs"
	"log"
	"mime"
	"net"
	"net/http"
	"os"
	"os/exec"
	"os/signal"
	"runtime"
	"syscall"
	"time"
)

//go:embed all:dist
var distFS embed.FS

func openBrowser(url string) {
	var cmd string
	var args []string

	switch runtime.GOOS {
	case "windows":
		cmd = "rundll32"
		args = []string{"url.dll,FileProtocolHandler", url}
	case "darwin":
		cmd = "open"
		args = []string{url}
	default: // linux, freebsd, etc.
		cmd = "xdg-open"
		args = []string{url}
	}

	_ = exec.Command(cmd, args...).Start()
}

func main() {
	// Ensure proper MIME types for WASM and JS
	_ = mime.AddExtensionType(".wasm", "application/wasm")
	_ = mime.AddExtensionType(".js", "application/javascript")
	_ = mime.AddExtensionType(".mjs", "application/javascript")
	_ = mime.AddExtensionType(".css", "text/css")
	_ = mime.AddExtensionType(".svg", "image/svg+xml")

	// Determine filesystem: use embedded dist or fallback to local disk
	var fileSystem http.FileSystem
	subFS, err := fs.Sub(distFS, "dist")
	if err == nil {
		if _, statErr := fs.Stat(subFS, "index.html"); statErr == nil {
			fileSystem = http.FS(subFS)
		}
	}

	if fileSystem == nil {
		if _, err := os.Stat("dist/index.html"); err == nil {
			fileSystem = http.Dir("dist")
		} else {
			fileSystem = http.Dir(".")
		}
	}

	fileServer := http.FileServer(fileSystem)

	handler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-cache")
		fileServer.ServeHTTP(w, r)
	})

	// Find an available port
	port := 8080
	var listener net.Listener
	for p := 8080; p <= 8090; p++ {
		l, err := net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", p))
		if err == nil {
			listener = l
			port = p
			break
		}
	}

	if listener == nil {
		l, err := net.Listen("tcp", "127.0.0.1:0")
		if err != nil {
			log.Fatalf("Failed to listen on any port: %v", err)
		}
		listener = l
		port = listener.Addr().(*net.TCPAddr).Port
	}

	url := fmt.Sprintf("http://localhost:%d", port)

	fmt.Println("==================================================================")
	fmt.Println(" 📡 Point File Creator")
	fmt.Printf(" 🌐 Local Server running at: %s\n", url)
	fmt.Println(" 🔒 100% Private & Client-Side: All processing stays in your browser")
	fmt.Println(" ⌨️  Press Ctrl+C to stop the application")
	fmt.Println("==================================================================")

	go func() {
		time.Sleep(300 * time.Millisecond)
		openBrowser(url)
	}()

	server := &http.Server{Handler: handler}

	sigChan := make(chan os.Signal, 1)
	signal.Notify(sigChan, os.Interrupt, syscall.SIGTERM)

	go func() {
		<-sigChan
		fmt.Println("\n🛑 Shutting down server...")
		_ = server.Close()
		os.Exit(0)
	}()

	if err := server.Serve(listener); err != nil && err != http.ErrServerClosed {
		log.Fatalf("Server error: %v", err)
	}
}
