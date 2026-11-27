// ==========================================
// CẤU HÌNH GOOGLE SHEET (KHÔNG CẦN API KEY)
// ==========================================
const CONFIG = {
  // Dán link Google Sheet của bạn vào đây:
  sheetUrl: "https://docs.google.com/spreadsheets/d/1giV9RExZCjUXsusnQpyfzfULIMEVmCSStvibeHElCvc/edit?usp=sharing",

  // Tên tab chứa dữ liệu bài hát (để trống nếu muốn lấy tab đầu tiên)
  sheetName: "Sheet1"
};

let rawSongs = [];

// Trích xuất Spreadsheet ID từ link Google Sheet
function extractSheetId(urlOrId) {
  if (!urlOrId) return "";
  const match = urlOrId.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return match ? match[1] : urlOrId.trim();
}

// Tải dữ liệu qua Google Visualization JSON endpoint (không cần API Key)
async function loadSongsFromGoogleSheet() {
  const sheetId = extractSheetId(CONFIG.sheetUrl);

  if (!sheetId || sheetId === "YOUR_SHEET_ID_HERE") {
    console.warn("Chưa cấu hình sheetUrl trong CONFIG.");
    return;
  }

  const sheetParam = CONFIG.sheetName
    ? `&sheet=${encodeURIComponent(CONFIG.sheetName)}`
    : "";

  const endpoint = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:json${sheetParam}`;

  try {
    const response = await fetch(endpoint);
    if (!response.ok) {
      throw new Error(`Lỗi tải dữ liệu từ Google Sheet: ${response.status}`);
    }

    const text = await response.text();
    // Google Visualization trả về chuỗi bọc kiểu: google.visualization.Query.setResponse({...});
    const jsonStr = text.substring(text.indexOf("{"), text.lastIndexOf("}") + 1);
    const data = JSON.parse(jsonStr);

    const cols = data.table.cols || [];
    const rows = data.table.rows || [];

    if (rows.length <= 1) {
      rawSongs = [];
      return;
    }

    // Chuyển đổi từng hàng thành mảng giá trị theo cột (A -> G)
    const parsedRows = rows.map(r => {
      const cells = r.c || [];
      return cols.map((_, idx) => {
        const cell = cells[idx];
        return cell && cell.v !== null && cell.v !== undefined ? String(cell.v) : "";
      });
    });

    // Dòng 2, cột G (index [1][6]) chứa thông báo chạy chữ
    const notice = (parsedRows[1] && parsedRows[1][6]) ? parsedRows[1][6].trim() : "";
    if (notice !== "") {
      document.getElementById('noticeText').innerText = notice;
      document.getElementById('noticeBanner').style.display = 'block';
    }

    // Bỏ dòng tiêu đề đầu tiên
    parsedRows.shift();
    rawSongs = parsedRows;
  } catch (err) {
    console.error("Không thể lấy dữ liệu bài hát:", err);
  }
}

window.onload = function () {
  if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    document.body.setAttribute('data-theme', 'dark');
    document.getElementById('themeIcon').innerText = '🌙';
  }

  if (typeof google !== 'undefined' && google.script && google.script.run) {
    google.script.run.withSuccessHandler(function (res) {
      if (res.notice && res.notice.trim() !== "") {
        document.getElementById('noticeText').innerText = res.notice;
        document.getElementById('noticeBanner').style.display = 'block';
      }
      rawSongs = res.songs || [];
    }).getAppData();
  } else {
    loadSongsFromGoogleSheet();
  }

  document.addEventListener('click', function (e) {
    if (!e.target.closest('.search-wrapper')) {
      document.getElementById('suggestionsDropdown').style.display = 'none';
    }
  });
};

function handleSearchInput() {
  const q = document.getElementById('mainSearchInput').value.toLowerCase().trim();
  const dropdown = document.getElementById('suggestionsDropdown');

  if (!q) {
    dropdown.style.display = 'none';
    return;
  }

  const matches = rawSongs.filter(song => {
    return (song[0] || '').toLowerCase().includes(q) ||
           (song[1] || '').toLowerCase().includes(q) ||
           (song[5] || '').toLowerCase().includes(q);
  }).slice(0, 6);

  if (matches.length === 0) {
    dropdown.style.display = 'none';
    return;
  }

  dropdown.innerHTML = matches.map(song => `
    <div class="suggestion-item" onclick="selectSuggestion(${rawSongs.indexOf(song)})">
      <div>
        <div class="suggestion-item-title">${song[0] || 'Chưa có tên'}</div>
        <div class="suggestion-item-sub">Tác giả: ${song[1] || 'KTH'} • Mùa: ${song[2] || '-'}</div>
      </div>
      <span style="font-size: 12px; color: var(--text-muted);">Xem bài ↗</span>
    </div>
  `).join('');

  dropdown.style.display = 'block';
}

function selectSuggestion(index) {
  document.getElementById('suggestionsDropdown').style.display = 'none';
  viewSongDetail(index);
}

function goHome() {
  document.getElementById('homeView').style.display = 'flex';
  document.getElementById('libraryView').style.display = 'none';
  document.getElementById('detailView').style.display = 'none';
  document.getElementById('mainSearchInput').value = '';
  document.getElementById('suggestionsDropdown').style.display = 'none';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function openLibrary(query) {
  document.getElementById('homeView').style.display = 'none';
  document.getElementById('libraryView').style.display = 'flex';
  document.getElementById('detailView').style.display = 'none';
  document.getElementById('suggestionsDropdown').style.display = 'none';

  if (query) {
    document.getElementById('seasonFilter').value = '';
    document.getElementById('genreFilter').value = '';
    document.getElementById('bookFilter').value = '';
  }
  filterSongs(query);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function executeSearch() {
  const q = document.getElementById('mainSearchInput').value.trim();
  openLibrary(q);
}

function filterSongs(presetQuery = '') {
  const search = (presetQuery || document.getElementById('mainSearchInput').value).toLowerCase().trim();
  const season = document.getElementById('seasonFilter').value;
  const genre = document.getElementById('genreFilter').value;
  const book = document.getElementById('bookFilter').value;

  const filtered = rawSongs.filter(song => {
    const matchSearch = !search ||
                        (song[0] || '').toLowerCase().includes(search) ||
                        (song[5] || '').toLowerCase().includes(search) ||
                        (song[1] || '').toLowerCase().includes(search) ||
                        (song[3] || '').toLowerCase().includes(search) ||
                        (song[2] || '').toLowerCase().includes(search);
    const matchSeason = !season || song[2] === season;
    const matchGenre = !genre || song[3] === genre;
    const matchBook = !book || song[4] === book;
    return matchSearch && matchSeason && matchGenre && matchBook;
  });

  document.getElementById('resultCount').innerText = `Tìm thấy ${filtered.length} bài hát`;

  const container = document.getElementById('songContainer');
  if (filtered.length === 0) {
    container.innerHTML = '<div style="grid-column: 1/-1; text-align:center; padding: 40px; color: var(--text-muted);">Không tìm thấy bài hát nào phù hợp.</div>';
    return;
  }

  container.innerHTML = filtered.map(song => `
    <div class="song-card" onclick="viewSongDetail(${rawSongs.indexOf(song)})">
      <div class="song-title">${song[0] || 'Chưa có tên'}</div>
      <div class="song-meta">
        <span class="meta-tag">✍️ ${song[1] || 'KTH'}</span>
        <span class="meta-tag">🌿 ${song[2] || '-'}</span>
        <span class="meta-tag">🎵 ${song[3] || '-'}</span>
      </div>
      <div class="song-preview">${song[5] || ''}</div>
    </div>
  `).join('');
}

function viewSongDetail(index) {
  const song = rawSongs[index];
  if (!song) return;

  document.getElementById('homeView').style.display = 'none';
  document.getElementById('libraryView').style.display = 'none';
  document.getElementById('detailView').style.display = 'flex';

  document.getElementById('detailContent').innerHTML = `
    <div class="detail-title">${song[0] || 'Chưa có tên'}</div>
    <div class="detail-meta-box">
      <span class="meta-tag">✍️ Tác giả: ${song[1] || 'KTH'}</span>
      <span class="meta-tag">🌿 Mùa: ${song[2] || '-'}</span>
      <span class="meta-tag">🎵 Thể loại: ${song[3] || '-'}</span>
      <span class="meta-tag">📖 Sách: ${song[4] || '-'}</span>
    </div>
    <div class="detail-lyrics">${song[5] || ''}</div>
  `;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function backToLibrary() {
  document.getElementById('detailView').style.display = 'none';
  document.getElementById('libraryView').style.display = 'flex';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function toggleTheme() {
  const body = document.body;
  const icon = document.getElementById('themeIcon');
  if (body.getAttribute('data-theme') === 'dark') {
    body.removeAttribute('data-theme');
    icon.innerText = '☀️';
  } else {
    body.setAttribute('data-theme', 'dark');
    icon.innerText = '🌙';
  }
}