# Collaborative Video Editor Setup Instructions

This guide provides step-by-step instructions to create and host a live collaborative video editor website. The editor allows multiple users to edit videos, import media, and see each other's cursors in real-time. The setup is designed to be simple, minimizing command-line usage, and avoids Firebase due to storage limits. The project uses Node.js, Express, Socket.IO for real-time collaboration, and HTML5 with canvas for video editing, making it suitable for hosting on platforms like Render or Heroku.

## Project Overview

- **Backend**: Node.js with Express for serving the app and handling file uploads.
- **Real-time Collaboration**: Socket.IO for syncing cursor movements and editing actions.
- **Frontend**: HTML5 video and canvas for basic video editing (trim, crop, add text).
- **Storage**: Local server storage for simplicity, with Multer for file uploads.
- **Deployment**: Instructions for hosting on Render or similar platforms with minimal configuration.
- **Features**:
  - Import video/audio files (up to 100MB per file).
  - Basic editing: trim, crop, add text overlays.
  - Real-time cursor tracking and user presence.
  - Simple project setup with a single command to start.

## Prerequisites

Before starting, ensure you have:
- **Node.js** (v16 or later): Download and install from [nodejs.org](https://nodejs.org).
- **Git**: For cloning the project (optional, can download manually).
- **A code editor**: VS Code or Cursor IDE recommended.
- **A hosting platform account**: Render (free tier) or Heroku recommended.
- **Basic knowledge**: Familiarity with JavaScript and web development is helpful but not required.

## Step 1: Project Setup

1. **Create a Project Folder**:
   - Create a folder named `collaborative-video-editor` on your computer.
   - Open it in your code editor (e.g., Cursor IDE).

2. **Initialize the Project**:
   - Open your editor's terminal (in Cursor IDE, use `Terminal > New Terminal`).
   - Run the following command to set up a Node.js project:
     ```bash
     npm init -y
     ```
   - This creates a `package.json` file with default settings.

3. **Install Dependencies**:
   - Install the required Node.js packages by running:
     ```bash
     npm install express socket.io multer
     ```
   - These packages handle the server (Express), real-time communication (Socket.IO), and file uploads (Multer).

4. **Create Project Structure**:
   - Create the following files and folders in `collaborative-video-editor`:
     ```
     collaborative-video-editor/
     ├── public/
     │   ├── index.html
     │   ├── styles.css
     │   ├── client.js
     │   └── video.js
     ├── uploads/
     ├── server.js
     └── package.json
     ```
   - The `public` folder will hold client-side files, `uploads` will store uploaded media, and `server.js` is the main server file.

## Step 2: Backend Implementation

Create the file `server.js` in the project root with the following code to set up the Express server and Socket.IO for real-time collaboration.

```javascript
const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const multer = require('multer');
const path = require('path');
const app = express();
const server = http.createServer(app);
const io = socketIo(server);

// Configure Multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname))
});
const upload = multer({ storage, limits: { fileSize: 100 * 1024 * 1024 } });

// Serve static files from the public directory
app.use(express.static('public'));
app.use('/uploads', express.static('uploads'));

// Handle file uploads
app.post('/upload', upload.single('file'), (req, res) => {
  if (req.file) {
    res.json({ filePath: `/uploads/${req.file.filename}` });
  } else {
    res.status(400).json({ error: 'File upload failed' });
  }
});

// Socket.IO for real-time collaboration
io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  // Broadcast cursor movements
  socket.on('cursor-move', (data) => {
    socket.broadcast.emit('cursor-move', { ...data, userId: socket.id });
  });

  // Broadcast editing actions
  socket.on('edit-action', (data) => {
    socket.broadcast.emit('edit-action', data);
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
    socket.broadcast.emit('user-disconnected', socket.id);
  });
});

// Start the server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
```

- **Explanation**:
  - Sets up an Express server with Socket.IO for real-time communication.
  - Uses Multer to handle file uploads, storing them in the `uploads` folder.
  - Serves static files from the `public` folder and uploaded files from `uploads`.
  - Listens for Socket.IO events like cursor movements and editing actions to sync between users.

## Step 3: Frontend Implementation

### 3.1 Create `index.html`
Create `public/index.html` to define the editor's user interface.

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Collaborative Video Editor</title>
  <link rel="stylesheet" href="styles.css">
</head>
<body>
  <div id="editor">
    <h1>Collaborative Video Editor</h1>
    <input type="file" id="fileInput" accept="video/*,audio/*">
    <div id="videoContainer">
      <video id="videoPlayer" controls></video>
      <canvas id="videoCanvas"></canvas>
    </div>
    <div id="controls">
      <button onclick="trimVideo()">Trim Video</button>
      <button onclick="cropVideo()">Crop Video</button>
      <button onclick="addText()">Add Text</button>
    </div>
    <div id="cursors"></div>
  </div>
  <script src="/socket.io/socket.io.js"></script>
  <script src="video.js"></script>
  <script src="client.js"></script>
</body>
</html>
```

- **Explanation**:
  - Includes a file input for uploading videos/audio, a video player, and a canvas for rendering edits.
  - Buttons for basic editing functions (trim, crop, add text).
  - Loads Socket.IO client, `video.js` for editing logic, and `client.js` for real-time collaboration.

### 3.2 Create `styles.css`
Create `public/styles.css` for basic styling.

```css
body {
  font-family: Arial, sans-serif;
  margin: 0;
  padding: 20px;
  background-color: #f0f0f0;
}
#editor {
  max-width: 1200px;
  margin: 0 auto;
}
#videoContainer {
  position: relative;
  width: 100%;
  max-width: 800px;
  margin: 20px 0;
}
#videoPlayer, #videoCanvas {
  width: 100%;
  max-width: 800px;
}
#videoCanvas {
  position: absolute;
  top: 0;
  left: 0;
  pointer-events: none;
}
#controls {
  margin: 20px 0;
}
button {
  padding: 10px 20px;
  margin-right: 10px;
  cursor: pointer;
}
.cursor {
  position: absolute;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background-color: red;
  pointer-events: none;
}
```

- **Explanation**:
  - Styles the editor layout, video player, and canvas.
  - Defines styles for user cursors as colored dots.

### 3.3 Create `video.js`
Create `public/video.js` for video editing functionality.

```javascript
let video = document.getElementById('videoPlayer');
let canvas = document.getElementById('videoCanvas');
let ctx = canvas.getContext('2d');
let startTime = 0;
let endTime = 0;
let cropRect = null;
let textOverlay = null;

function trimVideo() {
  startTime = prompt('Enter start time (seconds):', '0') || 0;
  endTime = prompt('Enter end time (seconds):', video.duration) || video.duration;
  video.currentTime = startTime;
  socket.emit('edit-action', { type: 'trim', startTime, endTime });
}

function cropVideo() {
  cropRect = { x: 50, y: 50, width: 200, height: 200 }; // Example crop
  drawCanvas();
  socket.emit('edit-action', { type: 'crop', cropRect });
}

function addText() {
  textOverlay = { text: prompt('Enter text:'), x: 100, y: 100, color: 'white' };
  drawCanvas();
  socket.emit('edit-action', { type: 'text', textOverlay });
}

function drawCanvas() {
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (cropRect) {
    ctx.strokeStyle = 'yellow';
    ctx.strokeRect(cropRect.x, cropRect.y, cropRect.width, cropRect.height);
  }
  if (textOverlay) {
    ctx.fillStyle = textOverlay.color;
    ctx.font = '20px Arial';
    ctx.fillText(textOverlay.text, textOverlay.x, textOverlay.y);
  }
}

video.addEventListener('loadedmetadata', () => {
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
});

document.getElementById('fileInput').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (file) {
    const formData = new FormData();
    formData.append('file', file);
    fetch('/upload', {
      method: 'POST',
      body: formData
    })
      .then(res => res.json())
      .then(data => {
        video.src = data.filePath;
        video.load();
        socket.emit('edit-action', { type: 'load', filePath: data.filePath });
      });
  }
});
```

- **Explanation**:
  - Handles video editing (trim, crop, text overlay) using HTML5 canvas.
  - Uploads files via a POST request to `/upload`.
  - Emits editing actions to sync with other users via Socket.IO.

### 3.4 Create `client.js`
Create `public/client.js` for real-time collaboration and cursor tracking.

```javascript
const socket = io();
const cursors = document.getElementById('cursors');

socket.on('cursor-move', (data) => {
  let cursor = document.getElementById(`cursor-${data.userId}`);
  if (!cursor) {
    cursor = document.createElement('div');
    cursor.id = `cursor-${data.userId}`;
    cursor.className = 'cursor';
    cursors.appendChild(cursor);
  }
  cursor.style.left = `${data.x}px`;
  cursor.style.top = `${data.y}px`;
});

socket.on('edit-action', (data) => {
  if (data.type === 'load') {
    video.src = data.filePath;
    video.load();
  } else if (data.type === 'trim') {
    startTime = data.startTime;
    endTime = data.endTime;
    video.currentTime = startTime;
  } else if (data.type === 'crop') {
    cropRect = data.cropRect;
    drawCanvas();
  } else if (data.type === 'text') {
    textOverlay = data.textOverlay;
    drawCanvas();
  }
});

socket.on('user-disconnected', (userId) => {
  const cursor = document.getElementById(`cursor-${userId}`);
  if (cursor) cursor.remove();
});

document.addEventListener('mousemove', (e) => {
  socket.emit('cursor-move', {
    x: e.clientX,
    y: e.clientY
  });
});
```

- **Explanation**:
  - Connects to the Socket.IO server and handles cursor movement events.
  - Updates the video player and canvas based on editing actions from other users.
  - Removes cursors when users disconnect.

## Step 4: Local Testing

1. **Start the Server**:
   - In the terminal, navigate to the `collaborative-video-editor` folder.
   - Run:
     ```bash
     node server.js
     ```
   - This starts the server on `http://localhost:3000`.

2. **Test the Editor**:
   - Open a web browser and go to `http://localhost:3000`.
   - Upload a video or audio file (under 100MB).
   - Try trimming, cropping, or adding text.
   - Open another browser window (or incognito mode) to simulate multiple users and verify cursor movement and edit syncing.

## Step 5: Deployment

To host the editor online, use a platform like Render for simplicity. Render’s free tier supports Node.js apps and requires minimal configuration.

1. **Prepare for Deployment**:
   - Create a `Procfile` in the project root with:
     ```text
     web: node server.js
     ```
   - Ensure the `uploads` folder exists (create it manually if needed).
   - Update `package.json` with a start script:
     ```json
     "scripts": {
       "start": "node server.js"
     }
     ```

2. **Push to GitHub** (optional, for easier deployment):
   - Initialize a Git repository:
     ```bash
     git init
     git add .
     git commit -m "Initial commit"
     ```
   - Create a repository on GitHub and push your code:
     ```bash
     git remote add origin <your-repo-url>
     git push -u origin main
     ```

3. **Deploy to Render**:
   - Sign up at [render.com](https://render.com).
   - Create a new **Web Service** and connect your GitHub repository (or upload files manually).
   - Set the following configurations:
     - **Build Command**: `npm install`
     - **Start Command**: `npm start`
     - **Environment**: Node.js
   - Deploy the app. Render will provide a URL (e.g., `https://your-app.onrender.com`).

4. **Test the Deployed App**:
   - Visit the provided URL.
   - Test uploading, editing, and collaboration features with multiple browser windows.

## Step 6: Usage Instructions

- **Importing Media**: Use the file input to upload video/audio files (max 100MB).
- **Editing**:
  - **Trim**: Click "Trim Video" and enter start/end times in seconds.
  - **Crop**: Click "Crop Video" to apply a predefined crop rectangle (customizable in `video.js`).
  - **Add Text**: Click "Add Text" to add a text overlay at a fixed position.
- **Collaboration**: Open the editor in multiple browser tabs to see cursors and edits sync in real-time.
- **Hosting Notes**:
  - The `uploads` folder stores media files on the server. For production, consider a storage solution like AWS S3 if storage becomes an issue.
  - The free tier on Render may have limitations on storage and traffic; monitor usage.

## Troubleshooting

- **Server not starting**: Ensure all dependencies are installed (`npm install`) and Node.js is updated.
- **Cursors not showing**: Check browser console for Socket.IO errors and ensure the server is running.
- **File uploads failing**: Verify the `uploads` folder exists and is writable.
- **Deployment issues**: Check Render logs for errors and ensure the `Procfile` and `package.json` are correct.

## Next Steps

- **Enhance Editing**: Add more features like filters or transitions by extending `video.js`.
- **Optimize Storage**: Integrate a cloud storage service like AWS S3 for larger files.
- **Improve UI**: Use a CSS framework like Tailwind CSS for a polished look.
- **Authentication**: Add user authentication for private editing sessions (e.g., with Auth0).

This setup provides a functional collaborative video editor with minimal command-line usage, ready for hosting on a platform like Render. Use this Markdown file in Cursor IDE to guide development or further customize the project.