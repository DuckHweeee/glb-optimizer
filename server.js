// server.js - Simple HTTP server for GLB Optimizer UI
import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3001;

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const inputDir = path.join(__dirname, 'input');
        if (!fs.existsSync(inputDir)) {
            fs.mkdirSync(inputDir, { recursive: true });
        }
        cb(null, inputDir);
    },
    filename: (req, file, cb) => {
        cb(null, file.originalname);
    }
});

const upload = multer({ 
    storage: storage,
    fileFilter: (req, file, cb) => {
        const allowedTypes = ['.glb', '.gltf'];
        const ext = path.extname(file.originalname).toLowerCase();
        cb(null, allowedTypes.includes(ext));
    },
    limits: {
        fileSize: 500 * 1024 * 1024 // 500MB limit
    }
});

// Serve static files from public directory
app.use(express.static(path.join(__dirname, 'public')));

// API endpoint for file upload and optimization
app.post('/api/optimize', upload.array('files'), async (req, res) => {
    try {
        const { optimization } = req.body;
        const files = req.files;

        if (!files || files.length === 0) {
            return res.status(400).json({ error: 'No files uploaded' });
        }

        // No need to validate optimization level since we only have one

        console.log(`Starting optimization for ${files.length} file(s)`);

        // Always use the main optimization script
        const scriptName = 'optimize.js';
        const scriptPath = path.join(__dirname, scriptName);

        if (!fs.existsSync(scriptPath)) {
            return res.status(500).json({ error: `Optimization script not found: ${scriptName}` });
        }

        // Set up Server-Sent Events for real-time progress
        res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
            'Access-Control-Allow-Origin': '*'
        });

        // Function to send progress updates
        const sendProgress = (data) => {
            res.write(`data: ${JSON.stringify(data)}\n\n`);
        };

        sendProgress({ type: 'start', message: 'Starting optimization...' });

        // Run the optimization script
        const nodeProcess = spawn('node', [scriptPath], {
            cwd: __dirname,
            stdio: ['pipe', 'pipe', 'pipe']
        });

        // Handle stdout
        nodeProcess.stdout.on('data', (data) => {
            const output = data.toString();
            console.log(output);
            sendProgress({ type: 'log', message: output });
        });

        // Handle stderr
        nodeProcess.stderr.on('data', (data) => {
            const error = data.toString();
            console.error(error);
            sendProgress({ type: 'error', message: error });
        });

        // Handle process completion
        nodeProcess.on('close', (code) => {
            if (code === 0) {
                console.log('Optimization completed successfully');
                
                // Get result files with file size info
                const outputDir = path.join(__dirname, 'output');
                const resultFiles = [];
                
                if (fs.existsSync(outputDir)) {
                    const fileNames = fs.readdirSync(outputDir);
                    fileNames.forEach(fileName => {
                        const filePath = path.join(outputDir, fileName);
                        const stats = fs.statSync(filePath);
                        resultFiles.push({
                            name: fileName,
                            size: stats.size,
                            sizeFormatted: `${(stats.size / (1024 * 1024)).toFixed(2)} MB`
                        });
                    });
                }
                
                sendProgress({ 
                    type: 'complete', 
                    message: 'Optimization completed successfully!',
                    resultFiles: resultFiles,
                    code: 0
                });
            } else {
                console.error(`Optimization process exited with code ${code}`);
                sendProgress({ 
                    type: 'error', 
                    message: `Process exited with code ${code}`,
                    code: code
                });
            }
            
            res.end();
        });

        // Handle process errors
        nodeProcess.on('error', (error) => {
            console.error('Failed to start optimization process:', error);
            sendProgress({ 
                type: 'error', 
                message: `Failed to start process: ${error.message}` 
            });
            res.end();
        });

    } catch (error) {
        console.error('API Error:', error);
        res.status(500).json({ error: error.message });
    }
});

// API endpoint to download optimized files
app.get('/api/download/:filename', (req, res) => {
    const filename = req.params.filename;
    const filePath = path.join(__dirname, 'output', filename);
    
    if (fs.existsSync(filePath)) {
        res.download(filePath);
    } else {
        res.status(404).json({ error: 'File not found' });
    }
});

// API endpoint to get file list
app.get('/api/files', (req, res) => {
    const inputDir = path.join(__dirname, 'input');
    const outputDir = path.join(__dirname, 'output');
    
    const inputFiles = fs.existsSync(inputDir) ? fs.readdirSync(inputDir) : [];
    const outputFiles = fs.existsSync(outputDir) ? fs.readdirSync(outputDir) : [];
    
    res.json({
        input: inputFiles,
        output: outputFiles
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`🚀 GLB Optimizer Server running at http://localhost:${PORT}`);
    console.log(`📁 Input directory: ${path.join(__dirname, 'input')}`);
    console.log(`📁 Output directory: ${path.join(__dirname, 'output')}`);
    console.log('');
    console.log('🎯 Optimization method:');
    console.log('   • Aggressive compression: ~70% reduction, good quality balance');
    console.log('');
    console.log('📖 Open your browser and navigate to the URL above to access the UI');
});