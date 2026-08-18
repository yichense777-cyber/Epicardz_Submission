#!/usr/bin/env node
// Copies pdfkit's font-metric (.afm) data files next to the esbuild output
// so pdfkit's runtime fs.readFileSync(path.join(__dirname, "data", ...))
// lookups still resolve after bundling flattens everything into one file.
const fs = require("fs");
const path = require("path");

const [, , srcDir, outputDir] = process.argv;
fs.cpSync(srcDir, path.join(outputDir, "data"), { recursive: true });
