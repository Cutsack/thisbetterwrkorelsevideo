// CapCut-Style Video Editor - Main Application State
let video = document.getElementById('videoPlayer');
let canvas = document.getElementById('videoCanvas');
let ctx = canvas.getContext('2d');
let isPlaying = false;
let selectedItem = null;
let timelineZoom = 1;
let timelineOffset = 0;

// Media and Timeline Management
let mediaLibrary = [];
let timelineClips = [];
let timelineTracks = [
  { id: 'video', name: 'Video', clips: [] },
  { id: 'audio', name: 'Audio', clips: [] },
  { id: 'text', name: 'Text', clips: [] }
];

// History for undo/redo
let history = [];
let historyIndex = -1;

// DOM Elements
const timelineTracksContainer = document.getElementById('timelineTracks');
const timelinePlayhead = document.getElementById('timelinePlayhead');
const timelineRuler = document.getElementById('timelineRuler');
const currentTimeDisplay = document.getElementById('currentTime');
const totalTimeDisplay = document.getElementById('totalTime');
const timelineZoomDisplay = document.getElementById('timelineZoom');
const mediaGrid = document.getElementById('mediaGrid');
const propertiesContent = document.getElementById('propertiesContent');
const playPauseBtn = document.getElementById('playPauseBtn');

// Initialize the application
document.addEventListener('DOMContentLoaded', () => {
  initializeEditMode();
  initializeTimeline();
  initializeMediaBrowser();
  initializePropertiesPanel();
  setupEventListeners();
});

// Timeline Management
function initializeTimeline() {
  updateTimelineTracks();
  updateTimelineRuler();
}

function updateTimelineTracks() {
  timelineTracksContainer.innerHTML = '';
  
  timelineTracks.forEach(track => {
    const trackElement = document.createElement('div');
    trackElement.className = 'timeline-track';
    trackElement.innerHTML = `
      <div class="track-label">${track.name}</div>
      <div class="track-clips" id="track-${track.id}"></div>
    `;
    timelineTracksContainer.appendChild(trackElement);
    
    const clipsContainer = trackElement.querySelector('.track-clips');
    track.clips.forEach(clip => {
      const clipElement = createTimelineClip(clip);
      clipsContainer.appendChild(clipElement);
    });
  });
}

function createTimelineClip(clip) {
  const clipElement = document.createElement('div');
  clipElement.className = 'timeline-clip';
  clipElement.style.left = `${(clip.startTime / getTotalDuration()) * 100}%`;
  clipElement.style.width = `${((clip.endTime - clip.startTime) / getTotalDuration()) * 100}%`;
  clipElement.textContent = clip.name;
  clipElement.dataset.clipId = clip.id;
  
  clipElement.addEventListener('click', () => selectTimelineItem(clip));
  clipElement.addEventListener('mousedown', (e) => startClipDrag(e, clip));
  
  return clipElement;
}

function updateTimelineRuler() {
  const totalDuration = getTotalDuration();
  if (!totalDuration) return;
  
  timelineRuler.innerHTML = '';
  const rulerWidth = timelineRuler.offsetWidth;
  const timeInterval = totalDuration / 10; // 10 marks
  
  for (let i = 0; i <= 10; i++) {
    const mark = document.createElement('div');
    mark.style.position = 'absolute';
    mark.style.left = `${(i / 10) * 100}%`;
    mark.style.top = '50%';
    mark.style.transform = 'translateY(-50%)';
    mark.style.width = '1px';
    mark.style.height = '20px';
    mark.style.background = '#666';
    mark.textContent = formatTime(i * timeInterval);
    mark.style.fontSize = '10px';
    mark.style.color = '#ccc';
    timelineRuler.appendChild(mark);
  }
}

function getTotalDuration() {
  let maxDuration = 0;
  timelineTracks.forEach(track => {
    track.clips.forEach(clip => {
      maxDuration = Math.max(maxDuration, clip.endTime);
    });
  });
  return maxDuration || 10; // Default 10 seconds
}

// Media Browser Management
function initializeMediaBrowser() {
  setupMediaSearch();
  setupMediaTabs();
}

function setupMediaSearch() {
  const searchInput = document.getElementById('mediaSearch');
  searchInput.addEventListener('input', (e) => {
    filterMedia(e.target.value);
  });
}

function setupMediaTabs() {
  const tabButtons = document.querySelectorAll('.tab-btn');
  tabButtons.forEach(btn => {
    btn.addEventListener('click', (e) => {
      tabButtons.forEach(b => b.classList.remove('active'));
      e.target.classList.add('active');
      filterMediaByType(e.target.textContent.toLowerCase());
    });
  });
}

function filterMedia(searchTerm) {
  const mediaItems = document.querySelectorAll('.media-item');
  mediaItems.forEach(item => {
    const name = item.dataset.name.toLowerCase();
    if (name.includes(searchTerm.toLowerCase())) {
      item.style.display = 'block';
    } else {
      item.style.display = 'none';
    }
  });
}

function filterMediaByType(type) {
  const mediaItems = document.querySelectorAll('.media-item');
  mediaItems.forEach(item => {
    const mediaType = item.dataset.type;
    if (type === 'all' || mediaType === type) {
      item.style.display = 'block';
    } else {
      item.style.display = 'none';
    }
  });
}

function addMediaToLibrary(file, filePath) {
  const mediaItem = {
    id: Date.now(),
    name: file.name,
    type: file.type.startsWith('video/') ? 'video' : 
          file.type.startsWith('audio/') ? 'audio' : 'image',
    path: filePath,
    duration: 0,
    thumbnail: null
  };
  
  mediaLibrary.push(mediaItem);
  displayMediaItem(mediaItem);
  
  // Get duration for video/audio files
  if (mediaItem.type === 'video' || mediaItem.type === 'audio') {
    const media = document.createElement(mediaItem.type);
    media.src = filePath;
    media.addEventListener('loadedmetadata', () => {
      mediaItem.duration = media.duration;
      updateMediaItemDisplay(mediaItem);
    });
  }
}

function displayMediaItem(mediaItem) {
  const mediaElement = document.createElement('div');
  mediaElement.className = 'media-item';
  mediaElement.dataset.mediaId = mediaItem.id;
  mediaElement.dataset.name = mediaItem.name;
  mediaElement.dataset.type = mediaItem.type;
  
  mediaElement.innerHTML = `
    <div class="media-thumbnail">
      ${mediaItem.type === 'video' ? '🎥' : 
        mediaItem.type === 'audio' ? '🎵' : '🖼️'}
    </div>
    <div class="media-info">
      <div class="media-name">${mediaItem.name}</div>
      <div class="media-duration">${formatTime(mediaItem.duration)}</div>
    </div>
  `;
  
  // Make draggable
  mediaElement.draggable = true;
  mediaElement.addEventListener('dragstart', (e) => {
    e.dataTransfer.setData('text/plain', JSON.stringify(mediaItem));
    mediaElement.classList.add('dragging');
  });
  
  mediaElement.addEventListener('dragend', () => {
    mediaElement.classList.remove('dragging');
  });
  
  mediaGrid.appendChild(mediaElement);
}

function updateMediaItemDisplay(mediaItem) {
  const element = document.querySelector(`[data-media-id="${mediaItem.id}"]`);
  if (element) {
    const durationEl = element.querySelector('.media-duration');
    if (durationEl) {
      durationEl.textContent = formatTime(mediaItem.duration);
    }
  }
}

// Properties Panel Management
function initializePropertiesPanel() {
  showNoSelection();
}

function showNoSelection() {
  propertiesContent.innerHTML = `
    <div class="no-selection">
      <p>Select an item to edit its properties</p>
    </div>
  `;
}

function showPropertiesForItem(item) {
  if (!item) {
    showNoSelection();
    return;
  }
  
  let propertiesHTML = '';
  
  if (item.type === 'video' || item.type === 'audio') {
    propertiesHTML = `
      <div class="property-group">
        <h4>Transform</h4>
        <div class="property-item">
          <span class="property-label">Position X</span>
          <input type="number" class="property-input" value="${item.x || 0}" 
                 onchange="updateItemProperty('${item.id}', 'x', this.value)">
        </div>
        <div class="property-item">
          <span class="property-label">Position Y</span>
          <input type="number" class="property-input" value="${item.y || 0}" 
                 onchange="updateItemProperty('${item.id}', 'y', this.value)">
        </div>
        <div class="property-item">
          <span class="property-label">Scale</span>
          <input type="range" class="property-slider" min="0.1" max="2" step="0.1" 
                 value="${item.scale || 1}" 
                 onchange="updateItemProperty('${item.id}', 'scale', this.value)">
        </div>
        <div class="property-item">
          <span class="property-label">Opacity</span>
          <input type="range" class="property-slider" min="0" max="1" step="0.1" 
                 value="${item.opacity || 1}" 
                 onchange="updateItemProperty('${item.id}', 'opacity', this.value)">
        </div>
      </div>
    `;
  } else if (item.type === 'text') {
    propertiesHTML = `
      <div class="property-group">
        <h4>Text</h4>
        <div class="property-item">
          <span class="property-label">Text</span>
          <input type="text" class="property-input" value="${item.text || ''}" 
                 onchange="updateItemProperty('${item.id}', 'text', this.value)">
        </div>
        <div class="property-item">
          <span class="property-label">Font Size</span>
          <input type="number" class="property-input" value="${item.fontSize || 20}" 
                 onchange="updateItemProperty('${item.id}', 'fontSize', this.value)">
        </div>
        <div class="property-item">
          <span class="property-label">Color</span>
          <input type="color" class="property-input" value="${item.color || '#ffffff'}" 
                 onchange="updateItemProperty('${item.id}', 'color', this.value)">
        </div>
      </div>
      <div class="property-group">
        <h4>Transform</h4>
        <div class="property-item">
          <span class="property-label">Position X</span>
          <input type="number" class="property-input" value="${item.x || 100}" 
                 onchange="updateItemProperty('${item.id}', 'x', this.value)">
        </div>
        <div class="property-item">
          <span class="property-label">Position Y</span>
          <input type="number" class="property-input" value="${item.y || 100}" 
                 onchange="updateItemProperty('${item.id}', 'y', this.value)">
        </div>
      </div>
    `;
  }
  
  propertiesContent.innerHTML = propertiesHTML;
}

function updateItemProperty(itemId, property, value) {
  const item = findItemById(itemId);
  if (item) {
    item[property] = parseFloat(value) || value;
    updateCanvas();
    socket.emit('edit-action', { type: 'update-item', item });
  }
}

function findItemById(id) {
  for (let track of timelineTracks) {
    const item = track.clips.find(clip => clip.id === id);
    if (item) return item;
  }
  return null;
}

// Timeline Interactions
function selectTimelineItem(item) {
  selectedItem = item;
  showPropertiesForItem(item);
  
  // Update visual selection
  document.querySelectorAll('.timeline-clip').forEach(clip => {
    clip.classList.remove('selected');
  });
  document.querySelector(`[data-clip-id="${item.id}"]`)?.classList.add('selected');
}

function startClipDrag(e, clip) {
  e.preventDefault();
  const startX = e.clientX;
  const startTime = clip.startTime;
  
  function handleDrag(e) {
    const deltaX = e.clientX - startX;
    const timeDelta = (deltaX / timelineTracksContainer.offsetWidth) * getTotalDuration();
    const newStartTime = Math.max(0, startTime + timeDelta);
    const newEndTime = newStartTime + (clip.endTime - clip.startTime);
    
    clip.startTime = newStartTime;
    clip.endTime = newEndTime;
    
    updateTimelineTracks();
    socket.emit('edit-action', { type: 'move-clip', clip });
  }
  
  function handleDragEnd() {
    document.removeEventListener('mousemove', handleDrag);
    document.removeEventListener('mouseup', handleDragEnd);
  }
  
  document.addEventListener('mousemove', handleDrag);
  document.addEventListener('mouseup', handleDragEnd);
}

// Timeline Controls
function zoomTimeline(direction) {
  if (direction === 'in') {
    timelineZoom = Math.min(timelineZoom * 1.2, 5);
  } else {
    timelineZoom = Math.max(timelineZoom / 1.2, 0.1);
  }
  
  timelineZoomDisplay.textContent = `${Math.round(timelineZoom * 100)}%`;
  updateTimelineTracks();
}

function fitTimeline() {
  timelineZoom = 1;
  timelineOffset = 0;
  timelineZoomDisplay.textContent = '100%';
  updateTimelineTracks();
}

// Playback Controls
function togglePlayPause() {
  if (!video.duration || !isFinite(video.duration)) return;
  
  if (isPlaying) {
    video.pause();
    playPauseBtn.textContent = '▶️';
  } else {
    video.play().catch(err => {
      console.log('Play failed:', err);
    });
    playPauseBtn.textContent = '⏸️';
  }
  isPlaying = !isPlaying;
}

function skipBackward() {
  if (video.duration && isFinite(video.duration)) {
    video.currentTime = Math.max(0, video.currentTime - 5);
  }
}

function skipForward() {
  if (video.duration && isFinite(video.duration)) {
    video.currentTime = Math.min(video.duration, video.currentTime + 5);
  }
}

// Always in edit mode with live preview
function initializeEditMode() {
  video.controls = false;
  canvas.style.pointerEvents = 'auto';
}

// History Management
function saveToHistory() {
  history = history.slice(0, historyIndex + 1);
  history.push({
    timelineTracks: JSON.parse(JSON.stringify(timelineTracks)),
    selectedItem: selectedItem
  });
  historyIndex++;
  
  // Limit history size
  if (history.length > 50) {
    history.shift();
    historyIndex--;
  }
}

function undo() {
  if (historyIndex > 0) {
    historyIndex--;
    const state = history[historyIndex];
    timelineTracks = JSON.parse(JSON.stringify(state.timelineTracks));
    selectedItem = state.selectedItem;
    updateTimelineTracks();
    showPropertiesForItem(selectedItem);
    socket.emit('edit-action', { type: 'undo', state });
  }
}

function redo() {
  if (historyIndex < history.length - 1) {
    historyIndex++;
    const state = history[historyIndex];
    timelineTracks = JSON.parse(JSON.stringify(state.timelineTracks));
    selectedItem = state.selectedItem;
    updateTimelineTracks();
    showPropertiesForItem(selectedItem);
    socket.emit('edit-action', { type: 'redo', state });
  }
}

// Canvas Rendering
function updateCanvas() {
  if (!video.videoWidth) return;
  
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  
  // Render all visible items at current time
  const currentTime = video.currentTime;
  
  timelineTracks.forEach(track => {
    track.clips.forEach(clip => {
      if (currentTime >= clip.startTime && currentTime <= clip.endTime) {
        renderClip(clip, currentTime);
      }
    });
  });
}

function renderClip(clip, time) {
  if (clip.type === 'text') {
    ctx.fillStyle = clip.color || '#ffffff';
    ctx.font = `${clip.fontSize || 20}px Arial`;
    ctx.fillText(clip.text || '', clip.x || 100, clip.y || 100);
    
    // Always show selection box for selected items
    if (selectedItem === clip) {
      const textMetrics = ctx.measureText(clip.text || '');
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.strokeRect(clip.x - 2, clip.y - clip.fontSize, textMetrics.width + 4, clip.fontSize + 4);
    }
  }
  // Add more clip types as needed
}

// Utility Functions
function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function updateTimeline() {
  if (!video.duration || !isFinite(video.duration)) return;
  
  const progress = (video.currentTime / video.duration) * 100;
  timelinePlayhead.style.left = `${progress}%`;
  
  currentTimeDisplay.textContent = formatTime(video.currentTime);
  totalTimeDisplay.textContent = formatTime(video.duration);
  
  updateCanvas();
}

// Event Listeners Setup
function setupEventListeners() {
  // Video events
  video.addEventListener('loadedmetadata', () => {
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    updateTimeline();
  });
  
  video.addEventListener('timeupdate', updateTimeline);
  
  video.addEventListener('loadeddata', () => {
    totalTimeDisplay.textContent = formatTime(video.duration);
  });
  
  // File upload
  document.getElementById('fileInput').addEventListener('change', handleFileUpload);
  
  // Timeline click to seek
  timelineTracksContainer.addEventListener('click', (e) => {
    if (e.target.classList.contains('timeline-track') || e.target.classList.contains('track-clips')) {
      if (!video.duration || !isFinite(video.duration)) return;
      
      const rect = timelineTracksContainer.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const percentage = clickX / rect.width;
      const newTime = percentage * video.duration;
      
      if (isFinite(newTime)) {
        video.currentTime = newTime;
        updateTimeline();
        socket.emit('edit-action', { type: 'seek', time: newTime });
      }
    }
  });
  
  // Timeline drop zone
  timelineTracksContainer.addEventListener('dragover', (e) => {
    e.preventDefault();
  });
  
  timelineTracksContainer.addEventListener('drop', (e) => {
    e.preventDefault();
    const mediaData = JSON.parse(e.dataTransfer.getData('text/plain'));
    addClipToTimeline(mediaData, e);
  });
}

function handleFileUpload(e) {
  const files = Array.from(e.target.files);
  files.forEach(file => {
    const formData = new FormData();
    formData.append('file', file);
    
    fetch('/upload', {
      method: 'POST',
      body: formData
    })
    .then(res => res.json())
    .then(data => {
      addMediaToLibrary(file, data.filePath);
      socket.emit('edit-action', { type: 'add-media', media: { file, filePath: data.filePath } });
    })
    .catch(err => {
      console.error('Upload failed:', err);
      alert('File upload failed. Please try again.');
    });
  });
}

function addClipToTimeline(mediaItem, dropEvent) {
  const rect = timelineTracksContainer.getBoundingClientRect();
  const dropX = dropEvent.clientX - rect.left;
  const dropTime = (dropX / rect.width) * getTotalDuration();
  
  const clip = {
    id: Date.now(),
    mediaId: mediaItem.id,
    name: mediaItem.name,
    type: mediaItem.type,
    startTime: dropTime,
    endTime: dropTime + (mediaItem.duration || 5),
    x: 0,
    y: 0,
    scale: 1,
    opacity: 1
  };
  
  // Add to appropriate track
  const track = timelineTracks.find(t => t.id === mediaItem.type) || timelineTracks[0];
  track.clips.push(clip);
  
  updateTimelineTracks();
  saveToHistory();
  socket.emit('edit-action', { type: 'add-clip', clip, trackId: track.id });
}

// Media tab switching
function switchMediaTab(tab) {
  document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
  document.querySelector(`[onclick="switchMediaTab('${tab}')"]`).classList.add('active');
  filterMediaByType(tab);
}

// Add text function for testing
function addTextToTimeline() {
  const text = prompt('Enter text:');
  if (text) {
    const currentTime = video.currentTime || 0;
    const clip = {
      id: Date.now(),
      name: text,
      type: 'text',
      startTime: currentTime,
      endTime: currentTime + 5,
      text: text,
      x: 100,
      y: 100,
      color: '#ffffff',
      fontSize: 20
    };
    
    const track = timelineTracks.find(t => t.id === 'text');
    if (track) {
      track.clips.push(clip);
      updateTimelineTracks();
      saveToHistory();
      socket.emit('edit-action', { type: 'add-clip', clip, trackId: 'text' });
    }
  }
}
