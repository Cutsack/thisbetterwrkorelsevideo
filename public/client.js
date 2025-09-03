// CapCut-Style Collaborative Video Editor - Client Side
const socket = io();
const cursors = document.getElementById('cursors');
const usersList = document.getElementById('usersList');
const userCount = document.getElementById('userCount');

// User management
let connectedUsers = new Map();
let currentUserId = null;

// Initialize connection
socket.on('connect', () => {
  currentUserId = socket.id;
  // Clear existing users to prevent duplicates
  connectedUsers.clear();
  connectedUsers.set(currentUserId, { name: 'You', avatar: '👤', color: '#ff6b6b' });
  updateUsersList();
  updateUserCount();
  console.log('Connected to server:', socket.id);
});

// Cursor tracking
socket.on('cursor-move', (data) => {
  if (data.userId === currentUserId) return; // Don't show own cursor
  
  let cursor = document.getElementById(`cursor-${data.userId}`);
  if (!cursor) {
    cursor = document.createElement('div');
    cursor.id = `cursor-${data.userId}`;
    cursor.className = 'cursor';
    cursor.style.backgroundColor = data.color || getRandomColor();
    cursors.appendChild(cursor);
  }
  cursor.style.left = `${data.x}px`;
  cursor.style.top = `${data.y}px`;
});

// Handle all collaborative edit actions
socket.on('edit-action', (data) => {
  switch (data.type) {
    case 'load':
      if (data.filePath) {
        video.src = data.filePath;
        video.load();
      }
      break;
      
    case 'add-media':
      if (data.media) {
        addMediaToLibrary(data.media.file, data.media.filePath);
      }
      break;
      
    case 'add-clip':
      if (data.clip && data.trackId) {
        const track = timelineTracks.find(t => t.id === data.trackId);
        if (track) {
          track.clips.push(data.clip);
          updateTimelineTracks();
        }
      }
      break;
      
    case 'move-clip':
      if (data.clip) {
        const track = timelineTracks.find(t => t.clips.some(c => c.id === data.clip.id));
        if (track) {
          const clip = track.clips.find(c => c.id === data.clip.id);
          if (clip) {
            clip.startTime = data.clip.startTime;
            clip.endTime = data.clip.endTime;
            updateTimelineTracks();
          }
        }
      }
      break;
      
    case 'update-item':
      if (data.item) {
        const track = timelineTracks.find(t => t.clips.some(c => c.id === data.item.id));
        if (track) {
          const clip = track.clips.find(c => c.id === data.item.id);
          if (clip) {
            Object.assign(clip, data.item);
            updateCanvas();
            if (selectedItem && selectedItem.id === data.item.id) {
              showPropertiesForItem(clip);
            }
          }
        }
      }
      break;
      
    case 'select-item':
      if (data.itemId) {
        const item = findItemById(data.itemId);
        if (item) {
          selectTimelineItem(item);
        }
      }
      break;
      
    case 'seek':
      if (data.time !== undefined && isFinite(data.time)) {
        video.currentTime = data.time;
        updateTimeline();
      }
      break;
      
    case 'mode-change':
      // Mode change no longer needed - always in edit mode
      break;
      
    case 'undo':
      if (data.state) {
        timelineTracks = JSON.parse(JSON.stringify(data.state.timelineTracks));
        selectedItem = data.state.selectedItem;
        updateTimelineTracks();
        showPropertiesForItem(selectedItem);
      }
      break;
      
    case 'redo':
      if (data.state) {
        timelineTracks = JSON.parse(JSON.stringify(data.state.timelineTracks));
        selectedItem = data.state.selectedItem;
        updateTimelineTracks();
        showPropertiesForItem(selectedItem);
      }
      break;
      
    case 'playback':
      if (data.action === 'play') {
        video.play();
        playPauseBtn.textContent = '⏸️';
        isPlaying = true;
      } else if (data.action === 'pause') {
        video.pause();
        playPauseBtn.textContent = '▶️';
        isPlaying = false;
      }
      break;
  }
});

// User connection management
socket.on('user-connected', (userId) => {
  console.log('User connected:', userId);
  connectedUsers.set(userId, { 
    name: `User ${userId.slice(-4)}`, 
    avatar: '👤', 
    color: getRandomColor() 
  });
  updateUsersList();
  updateUserCount();
});

socket.on('user-disconnected', (userId) => {
  console.log('User disconnected:', userId);
  const cursor = document.getElementById(`cursor-${userId}`);
  if (cursor) cursor.remove();
  
  connectedUsers.delete(userId);
  updateUsersList();
  updateUserCount();
});

// Update users list display
function updateUsersList() {
  if (!usersList) return;
  
  usersList.innerHTML = '';
  
  connectedUsers.forEach((user, userId) => {
    const userItem = document.createElement('div');
    userItem.className = `user-item ${userId === currentUserId ? 'current-user' : ''}`;
    userItem.innerHTML = `
      <span class="user-avatar">${user.avatar}</span>
      <span class="user-name">${user.name}</span>
    `;
    usersList.appendChild(userItem);
  });
}

// Update user count indicator
function updateUserCount() {
  if (userCount) {
    userCount.textContent = `👥 ${connectedUsers.size}`;
  }
}

// Generate random color for cursors
function getRandomColor() {
  const colors = ['#ff6b6b', '#4ecdc4', '#45b7d1', '#96ceb4', '#feca57', '#ff9ff3', '#54a0ff'];
  return colors[Math.floor(Math.random() * colors.length)];
}

// Enhanced cursor tracking with throttling
let cursorThrottle = false;
document.addEventListener('mousemove', (e) => {
  if (!cursorThrottle) {
    socket.emit('cursor-move', {
      x: e.clientX,
      y: e.clientY,
      color: connectedUsers.get(currentUserId)?.color || '#ff6b6b'
    });
    cursorThrottle = true;
    setTimeout(() => { cursorThrottle = false; }, 16); // ~60fps
  }
});

// Enhanced collaboration functions
function broadcastClipSelection(clip) {
  if (clip) {
    socket.emit('edit-action', { type: 'select-item', itemId: clip.id });
  }
}

function broadcastPlaybackAction(action) {
  socket.emit('edit-action', { type: 'playback', action });
}

// Override existing functions to add collaboration
const originalSelectTimelineItem = selectTimelineItem;
selectTimelineItem = function(item) {
  originalSelectTimelineItem(item);
  broadcastClipSelection(item);
};

const originalTogglePlayPause = togglePlayPause;
togglePlayPause = function() {
  originalTogglePlayPause();
  broadcastPlaybackAction(isPlaying ? 'play' : 'pause');
};

// Initialize collaboration features
document.addEventListener('DOMContentLoaded', () => {
  // Add visual indicators for collaborative features
  addCollaborationIndicators();
});

function addCollaborationIndicators() {
  // Add real-time indicators to timeline clips
  const style = document.createElement('style');
  style.textContent = `
    .timeline-clip.collaborating {
      box-shadow: 0 0 8px rgba(255, 107, 107, 0.5);
      animation: pulse-collaboration 2s infinite;
    }
    
    @keyframes pulse-collaboration {
      0%, 100% { box-shadow: 0 0 8px rgba(255, 107, 107, 0.5); }
      50% { box-shadow: 0 0 12px rgba(255, 107, 107, 0.8); }
    }
    
    .user-cursor {
      position: absolute;
      width: 12px;
      height: 12px;
      border-radius: 50%;
      pointer-events: none;
      border: 2px solid white;
      box-shadow: 0 2px 4px rgba(0,0,0,0.3);
      transition: all 0.1s ease;
    }
    
    .user-cursor::after {
      content: attr(data-user);
      position: absolute;
      top: -25px;
      left: 50%;
      transform: translateX(-50%);
      background: rgba(0,0,0,0.8);
      color: white;
      padding: 2px 6px;
      border-radius: 4px;
      font-size: 10px;
      white-space: nowrap;
    }
  `;
  document.head.appendChild(style);
}

// Enhanced media library collaboration
function broadcastMediaAddition(mediaItem) {
  socket.emit('edit-action', { 
    type: 'add-media', 
    media: { 
      file: { name: mediaItem.name, type: mediaItem.type },
      filePath: mediaItem.path 
    } 
  });
}

// Override media addition to include collaboration
const originalAddMediaToLibrary = addMediaToLibrary;
addMediaToLibrary = function(file, filePath) {
  originalAddMediaToLibrary(file, filePath);
  const mediaItem = mediaLibrary[mediaLibrary.length - 1];
  broadcastMediaAddition(mediaItem);
};

// Real-time property updates
function broadcastPropertyUpdate(itemId, property, value) {
  socket.emit('edit-action', { 
    type: 'update-item', 
    item: { id: itemId, [property]: value } 
  });
}

// Override property updates to include collaboration
const originalUpdateItemProperty = updateItemProperty;
updateItemProperty = function(itemId, property, value) {
  originalUpdateItemProperty(itemId, property, value);
  broadcastPropertyUpdate(itemId, property, value);
};

// Enhanced timeline collaboration
function broadcastTimelineChange(type, data) {
  socket.emit('edit-action', { type, ...data });
}

// Override timeline functions for collaboration
const originalAddClipToTimeline = addClipToTimeline;
addClipToTimeline = function(mediaItem, dropEvent) {
  originalAddClipToTimeline(mediaItem, dropEvent);
  const clip = timelineTracks[timelineTracks.length - 1]?.clips[timelineTracks[timelineTracks.length - 1].clips.length - 1];
  if (clip) {
    broadcastTimelineChange('add-clip', { clip, trackId: mediaItem.type });
  }
};

// Connection status indicator
function updateConnectionStatus() {
  const status = socket.connected ? '🟢' : '🔴';
  const header = document.querySelector('.editor-header h1');
  if (header) {
    header.innerHTML = `🎬 CapCut Editor ${status}`;
  }
}

socket.on('connect', updateConnectionStatus);
socket.on('disconnect', updateConnectionStatus);

// Initialize connection status
updateConnectionStatus();
