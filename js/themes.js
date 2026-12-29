window.themes = [
  { id: 'general', name: 'พาสเทลคลาสสิก', badge: 'โหมด: พาสเทลคลาสสิก', icon: 'sparkles', watermark: 'dots', ornaments: ['★', '♥', '✦'], bg: '#fff5f8', border: '#ffb3d1', accent: '#ff7eb3', shadow: '#d94e86', text: '#ff5299' },
  { id: 'thai', name: 'ภาษาไทย', badge: 'ธีม: ภาษาไทย', icon: 'feather', watermark: 'thai', ornaments: ['ก', 'ข', 'ฮ'], bg: '#fff9eb', border: '#f5d076', accent: '#e6a82e', shadow: '#b88014', text: '#c98a12' },
  { id: 'math', name: 'คณิตศาสตร์', badge: 'ธีม: คณิตศาสตร์', icon: 'compass', watermark: 'math', ornaments: ['π', '∑', '△'], bg: '#eef7ff', border: '#90caf9', accent: '#42a5f5', shadow: '#1e88e5', text: '#1976d2' },
  { id: 'sci', name: 'วิทย์และเทคโนโลยี', badge: 'ธีม: วิทย์และเทคโนโลยี', icon: 'atom', watermark: 'sci', ornaments: ['</>', '⚛', '01'], bg: '#f3efff', border: '#b39ddb', accent: '#7e57c2', shadow: '#5e35b1', text: '#673ab7' },
  { id: 'social', name: 'สังคมศึกษาฯ', badge: 'ธีม: สังคมศึกษาฯ', icon: 'globe-2', watermark: 'social', ornaments: ['N', 'S', 'E'], bg: '#fff3e6', border: '#ffcc80', accent: '#ffa726', shadow: '#fb8c00', text: '#ef6c00' },
  { id: 'pe', name: 'สุขศึกษาฯ', badge: 'ธีม: สุขศึกษาและพลศึกษา', icon: 'heart-pulse', watermark: 'pe', ornaments: ['♥', '✚', '⚡'], bg: '#edfaf1', border: '#a5d6a7', accent: '#66bb6a', shadow: '#43a047', text: '#2e7d32' },
  { id: 'art', name: 'ศิลปะ', badge: 'ธีม: ศิลปะ', icon: 'palette', watermark: 'art', ornaments: ['♫', '✎', '✿'], bg: '#fff0f3', border: '#f48fb1', accent: '#ec407a', shadow: '#d81b60', text: '#c2185b' },
  { id: 'career', name: 'การงานอาชีพ', badge: 'ธีม: การงานอาชีพ', icon: 'briefcase', watermark: 'career', ornaments: ['⚙', '✂', '✿'], bg: '#f5f2eb', border: '#bcaaa4', accent: '#8d6e63', shadow: '#6d4c41', text: '#5d4037' },
  { id: 'lang', name: 'ภาษาต่างประเทศ', badge: 'ธีม: ภาษาต่างประเทศ', icon: 'languages', watermark: 'lang', ornaments: ['A', 'あ', '文'], bg: '#e8f8f5', border: '#80cbc4', accent: '#26a69a', shadow: '#00897b', text: '#00796b' }
];

window.ballColors = ['#ff8fa3', '#ffb347', '#ffd166', '#6ede8a', '#4cc9f0', '#72efdd', '#b5179e', '#9d4edd'];
window.currentIcon = 'sparkles';
window.currentThemeId = 'general';
window.currentWatermark = 'dots';

window.renderThemeButtons = function() {
  const themeBar = document.getElementById('themeBar');
  themeBar.innerHTML = '';
  window.themes.forEach((t) => {
    const btn = document.createElement('button');
    btn.className = 'theme-btn' + (t.id === window.currentThemeId ? ' active' : '');
    btn.id = 'btn-' + t.id;
    btn.innerHTML = `<i data-lucide="${t.icon}" class="icon-xs"></i> ${t.name}`;
    btn.onclick = () => window.applyTheme(t);
    themeBar.appendChild(btn);
  });
  if (window.lucide) window.lucide.createIcons();
};

window.applyTheme = function(t) {
  window.currentThemeId = t.id;
  window.currentWatermark = t.watermark || 'dots';
  document.querySelectorAll('.theme-btn').forEach(b => b.classList.remove('active'));
  const activeBtn = document.getElementById('btn-' + t.id);
  if (activeBtn) activeBtn.classList.add('active');

  document.documentElement.style.setProperty('--bg-card', t.bg);
  document.documentElement.style.setProperty('--border-color', t.border);
  document.documentElement.style.setProperty('--accent-color', t.accent);
  document.documentElement.style.setProperty('--shadow-color', t.shadow);
  document.documentElement.style.setProperty('--text-title', t.text);
  document.getElementById('themeBadge').innerHTML = `<i data-lucide="${t.icon}" class="icon-xs"></i> ${t.badge}`;

  const orns = t.ornaments || ['★', '♥', '✦'];
  document.getElementById('ornTL').innerText = orns[0];
  document.getElementById('ornTR').innerText = orns[1];
  document.getElementById('ornBL').innerText = orns[2];

  window.currentIcon = t.icon;
  if (window.lucide) window.lucide.createIcons();
  if (window.syncBalls) window.syncBalls();
};