const fs = require('fs');
const zlib = require('zlib');
const path = require('path');

const inputFile = process.argv[2];
if (!inputFile) {
  console.error('Please provide an input file');
  process.exit(1);
}

const outputFile = inputFile + '.gz';
const gzip = zlib.createGzip();
const source = fs.createReadStream(inputFile);
const destination = fs.createWriteStream(outputFile);

source.pipe(gzip).pipe(destination).on('finish', () => {
  console.log('Compression finished:', outputFile);
  // Optional: delete original file
  // fs.unlinkSync(inputFile);
}).on('error', (err) => {
  console.error('Compression failed:', err);
  process.exit(1);
});
