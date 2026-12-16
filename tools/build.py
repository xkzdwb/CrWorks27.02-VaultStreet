"""Bundle src/ into a single self-contained index.html."""
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parent.parent
ESBUILD = ROOT / "tools" / "esbuild.exe"
SRC = ROOT / "src"

def main():
    bundle = ROOT / "build" / "bundle.js"
    bundle.parent.mkdir(exist_ok=True)
    cmd = [
        str(ESBUILD), str(SRC / "main.js"),
        "--bundle", "--format=iife", "--platform=browser",
        "--alias:three=" + str(ROOT / "vendor" / "three.module.js").replace("\\", "/"),
        "--target=es2020", "--minify", "--outfile=" + str(bundle),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        print(res.stdout)
        print(res.stderr)
        sys.exit(res.returncode)

    html = (SRC / "index.html").read_text(encoding="utf-8")
    css = (SRC / "style.css").read_text(encoding="utf-8")
    js = bundle.read_text(encoding="utf-8")
    out = html.replace("/*__STYLE__*/", css).replace("/*__SCRIPT__*/", js)
    assert "__STYLE__" not in out and "__SCRIPT__" not in out, "template token not replaced"
    target = ROOT / "index.html"
    target.write_text(out, encoding="utf-8")
    print(f"built {target}  ({target.stat().st_size/1024:.1f} KB, js {len(js)/1024:.1f} KB)")

if __name__ == "__main__":
    main()