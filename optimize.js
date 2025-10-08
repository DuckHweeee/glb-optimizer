// optimize-aggressive.js - Ultra aggressive optimization for 10-30 MB target
import fs from 'fs';
import path from 'path';
import { NodeIO } from '@gltf-transform/core';
import { 
  draco, 
  dedup, 
  prune, 
  quantize,
  resample,
  weld,
  unweld
} from '@gltf-transform/functions';

// === AGGRESSIVE CONFIGURATION for 10-30 MB target ===
const INPUT_DIR  = path.resolve('./input');
const OUTPUT_DIR = path.resolve('./output');

// Ultra aggressive settings
const TEXTURE_SIZE = 128;        // Very small textures (128x128)
const DRACO_LEVEL = 10;          // Maximum compression
const QUANTIZE_POSITION = 12;    // Reduce position precision
const QUANTIZE_NORMAL = 8;       // Reduce normal precision  
const QUANTIZE_TEXCOORD = 10;    // Reduce texture coordinate precision

async function optimizeFileAggressive(file) {
  const io = new NodeIO();
  const inputPath  = path.join(INPUT_DIR, file);
  const outputPath = path.join(OUTPUT_DIR, `optimized-${file}`);

  console.log(`🔧 AGGRESSIVE Optimizing: ${file}`);
  
  // Get initial file size
  const initialStats = fs.statSync(inputPath);
  const initialSizeMB = (initialStats.size / (1024 * 1024)).toFixed(2);
  console.log(`📊 Initial size: ${initialSizeMB} MB`);

  const doc = await io.read(inputPath);

  // Ultra-aggressive optimization pipeline
  await doc.transform(
    // Clean up
    dedup(),
    prune(),
    
    // Weld vertices to reduce geometry complexity
    weld({ tolerance: 0.001 }),
    
    // Aggressive quantization (reduces precision = smaller file)
    quantize({ 
      quantizePosition: QUANTIZE_POSITION, 
      quantizeNormal: QUANTIZE_NORMAL, 
      quantizeTexcoord: QUANTIZE_TEXCOORD 
    }),
    
    // Ultra-aggressive texture downsizing
    resample({ width: TEXTURE_SIZE, height: TEXTURE_SIZE }),
    
    // Maximum Draco compression
    draco({ compressionLevel: DRACO_LEVEL }),
    
    // Final cleanup
    prune()
  );

  await io.write(outputPath, doc);
  
  // Get final file size
  const finalStats = fs.statSync(outputPath);
  const finalSizeMB = (finalStats.size / (1024 * 1024)).toFixed(2);
  const reduction = ((1 - finalStats.size / initialStats.size) * 100).toFixed(1);
  
  console.log(`✅ Saved: ${outputPath}`);
  console.log(`📊 Final size: ${finalSizeMB} MB (${reduction}% reduction)`);
  
  if (finalStats.size > 30 * 1024 * 1024) {
    console.log(`⚠️  Still larger than 30MB target. Consider manual geometry reduction.`);
  } else if (finalStats.size <= 30 * 1024 * 1024 && finalStats.size >= 10 * 1024 * 1024) {
    console.log(`🎯 SUCCESS! File is within 10-30 MB target range.`);
  } else {
    console.log(`🎯 File is under 10MB - you could increase quality if needed.`);
  }
}

async function main() {
  if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR);

  const files = fs.readdirSync(INPUT_DIR)
    .filter(f => f.toLowerCase().endsWith('.glb') || f.toLowerCase().endsWith('.gltf'));

  console.log(`🚀 Starting ULTRA-AGGRESSIVE optimization for 10-30 MB target...`);
  console.log(`🎯 Settings: ${TEXTURE_SIZE}x${TEXTURE_SIZE} textures, Draco level ${DRACO_LEVEL}`);

  for (const file of files) {
    try {
      await optimizeFileAggressive(file);
    } catch (err) {
      console.error(`❌ Failed to optimize ${file}:`, err);
    }
  }

  console.log('\n🎯 Ultra-aggressive optimization complete!');
  console.log('📝 Tips for further reduction if still too large:');
  console.log('   - Use 3D software to manually reduce polygon count');
  console.log('   - Remove unnecessary materials/textures');
  console.log('   - Consider using even smaller texture sizes (64x64)');
}

main();