const fs = require('fs');
const path = require('path');

function walkDir(dir, callback) {
  fs.readdirSync(dir).forEach(f => {
    let dirPath = path.join(dir, f);
    let isDirectory = fs.statSync(dirPath).isDirectory();
    if (isDirectory) {
      walkDir(dirPath, callback);
    } else {
      callback(path.join(dir, f));
    }
  });
}

const patterns = [
  // Huge borders + shadows + backdrop-blur
  {
    regex: /bg-white\/70 backdrop-blur-xl border border-white\/80 rounded-\[[0-9.]+rem\] shadow-\[0_8px_30px_rgb\(0,0,0,0\.04\)\] overflow-hidden/g,
    replacement: "bg-white border rounded-xl shadow-sm overflow-hidden"
  },
  {
    regex: /bg-white\/70 backdrop-blur-xl border border-white\/80 shadow-\[0_8px_30px_rgb\(0,0,0,0\.04\)\] rounded-\[[0-9.]+rem\] overflow-hidden/g,
    replacement: "bg-white border shadow-sm rounded-xl overflow-hidden"
  },
  {
    regex: /bg-white\/70 backdrop-blur-xl border border-white\/80 rounded-\[[0-9.]+rem\] p-8 shadow-\[0_8px_30px_rgb\(0,0,0,0\.04\)\]/g,
    replacement: "bg-white border rounded-xl p-8 shadow-sm"
  },
  {
    regex: /bg-white\/70 backdrop-blur-xl border border-white\/80 p-8 rounded-\[[0-9.]+rem\] shadow-\[0_8px_30px_rgb\(0,0,0,0\.04\)\]/g,
    replacement: "bg-white border p-8 rounded-xl shadow-sm"
  },
  {
    regex: /bg-white\/70 backdrop-blur-md border border-white\/80 p-8 rounded-\[[0-9.]+rem\] shadow-\[0_8px_30px_rgb\(0,0,0,0\.04\)\]/g,
    replacement: "bg-white border p-8 rounded-xl shadow-sm"
  },
  {
    regex: /bg-white\/70 backdrop-blur-xl border border-white\/80 rounded-\[[0-9.]+rem\] shadow-\[0_8px_30px_rgb\(0,0,0,0\.04\)\]/g,
    replacement: "bg-white border rounded-xl shadow-sm"
  },
  {
    regex: /bg-white\/70 backdrop-blur-xl rounded-\[[0-9.]+rem\] shadow-\[0_8px_30px_rgb\(0,0,0,0\.04\)\] border border-white\/80 p-8/g,
    replacement: "bg-white rounded-xl shadow-sm border p-8"
  },
  {
    regex: /bg-white\/70 backdrop-blur-xl rounded-\[[0-9.]+rem\] shadow-\[0_8px_30px_rgb\(0,0,0,0\.04\)\] border border-white\/80 overflow-hidden/g,
    replacement: "bg-white rounded-xl shadow-sm border overflow-hidden"
  },
  {
    regex: /bg-white\/70 backdrop-blur-xl border border-white\/80 p-4 px-6 rounded-\[[0-9.]+rem\] shadow-sm/g,
    replacement: "bg-white border p-4 px-6 rounded-xl shadow-sm"
  },
  {
    regex: /border border-white\/50 bg-white\/30 backdrop-blur-md rounded-\[[0-9.]+rem\]/g,
    replacement: "border bg-white rounded-xl"
  },
  {
    regex: /border border-white\/50 bg-white\/30 backdrop-blur-md rounded-3xl/g,
    replacement: "border bg-white rounded-xl"
  },
  {
    regex: /bg-white\/70 backdrop-blur-md border border-white\/80 rounded-\[[0-9.]+rem\] shadow-sm/g,
    replacement: "bg-white border rounded-xl shadow-sm"
  },
  {
    regex: /bg-white\/70 backdrop-blur-xl border border-white\/80 rounded-\[[0-9.]+rem\] p-8 shadow-\[0_8px_30px_rgb\(0,0,0,0\.04\)\]/g,
    replacement: "bg-white border rounded-xl p-8 shadow-sm"
  },
  {
    regex: /bg-white\/70 backdrop-blur-xl rounded-2xl sm:rounded-\[[0-9.]+rem\] shadow-\[0_8px_30px_rgb\(0,0,0,0\.04\)\] border border-white\/80/g,
    replacement: "bg-white rounded-2xl sm:rounded-xl shadow-sm border"
  },
  {
    regex: /bg-white\/70 backdrop-blur-xl border border-white\/80/g,
    replacement: "bg-white border"
  },
  {
    regex: /border-b border-white\/40/g,
    replacement: "border-b"
  },
  {
    regex: /border-b border-white\/50/g,
    replacement: "border-b"
  },
  {
    regex: /divide-y divide-white\/50/g,
    replacement: "divide-y"
  },
  {
    regex: /border border-white\/50/g,
    replacement: "border"
  },
  {
    regex: /bg-white\/40/g,
    replacement: "bg-slate-50"
  },
  {
    regex: /bg-white\/50/g,
    replacement: "bg-slate-50"
  },
  {
    regex: /bg-white\/30/g,
    replacement: "bg-white"
  },
];

let filesProcessed = 0;
let filesChanged = 0;

walkDir('./src', (filePath) => {
  if (!filePath.endsWith('.tsx') && !filePath.endsWith('.ts')) return;
  filesProcessed++;
  
  let content = fs.readFileSync(filePath, 'utf8');
  let originalContent = content;
  
  patterns.forEach(pattern => {
    content = content.replace(pattern.regex, pattern.replacement);
  });
  
  if (content !== originalContent) {
    fs.writeFileSync(filePath, content);
    filesChanged++;
    console.log(`Updated ${filePath}`);
  }
});

console.log(`Processed ${filesProcessed} files, changed ${filesChanged} files.`);
