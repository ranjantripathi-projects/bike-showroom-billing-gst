#!/bin/bash
# Mac: double-click to open Showroom Desk in Chrome (or the default browser).
DIR="$(cd "$(dirname "$0")" && pwd)"
open -a "Google Chrome" --args --app="file://$DIR/index.html" 2>/dev/null || open "$DIR/index.html"
