// DS uses a fixed loopback origin so the browser can reopen its encrypted vault.
package main

import (
	"fmt"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"time"
)

func main() {
	const addr = "127.0.0.1:49627"
	exe, err := os.Executable()
	if err != nil {
		panic(err)
	}
	root := filepath.Join(filepath.Dir(exe), "app")
	if _, err = os.Stat(filepath.Join(root, "model.gguf")); err != nil {
		fmt.Println("Extract the entire DS folder first. Press Enter to close.")
		fmt.Scanln()
		return
	}
	ln, err := net.Listen("tcp4", addr)
	if err != nil {
		fmt.Println("Port in use. Close the previous DS window and try again. Press Enter to close.")
		fmt.Scanln()
		return
	}
	handler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		path := strings.TrimPrefix(r.URL.Path, "/")
		if path == "" {
			path = "index.html"
		}
		if r.Host != addr || filepath.Base(path) != path || strings.ContainsAny(path, "\\:") || strings.HasPrefix(path, ".") || (r.Method != "GET" && r.Method != "HEAD") || r.Header.Get("Sec-Fetch-Site") == "cross-site" {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Cross-Origin-Resource-Policy", "same-origin")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Cache-Control", "no-store")
		if strings.HasSuffix(path, ".js") {
			w.Header().Set("Content-Type", "text/javascript")
		}
		if strings.HasSuffix(path, ".wasm") {
			w.Header().Set("Content-Type", "application/wasm")
		}
		http.ServeFile(w, r, filepath.Join(root, path))
	})
	fmt.Println("DS is running locally. Keep this window open. Open http://" + addr + " in Chrome or Edge.")
	if runtime.GOOS == "windows" {
		exec.Command("rundll32.exe", "url.dll,FileProtocolHandler", "http://"+addr+"/").Start()
	}
	server := &http.Server{Handler: handler, ReadHeaderTimeout: 5 * time.Second}
	panic(server.Serve(ln))
}
