/* ============================================
   KELİMELİK — Yapay Zeka Rakibi
   Yalnız YAYGIN listeden oynar (dict.js, yaygin.txt): çocuğun bilmediği ya da çocuğa uygun
   olmayan sözcük tahtaya hiç gelmez. Yan yana oluşan sözcüklerin hepsi de yaygın olmak zorunda.
   Strateji: rafla ve tahtadaki harflerle kurulabilecek sözcükleri bul, tahtada dene,
   zorluğa göre en yüksek puanlılardan birini seç.
   ============================================ */
const KelimelikAI = (() => {

  // Ana fonksiyon: mevcut tahta ve raf için en iyi hamleyi bul
  // difficulty: 'kolay' | 'orta' | 'zor'
  function findBestMove(board, rackLetters, difficulty) {
    const diff = difficulty || 'orta';
    const maxLen = diff === 'kolay' ? 4 : diff === 'orta' ? 6 : 8;
    const topN   = diff === 'kolay' ? Infinity : diff === 'orta' ? 10 : 3;

    const E = KelimelikEngine, D = KelimelikDict;
    if (!D.isLoaded()) return null;

    const isEmpty = !board.some(row => row.some(c => c));
    const candidates = [];

    const common = D.yaygin();
    const words = collectWords(rackLetters, board, common, maxLen);
    if (!words.length) return null;

    // Her kelimeyi tahtada her konumda dene (önce yatay, sonra dikey)
    const lines = { yatay: readLines(board, true, isEmpty), dikey: readLines(board, false, isEmpty) };
    for (const word of words) {
      for (const horiz of [true, false]) {
        for (const { letters, sums, no } of horiz ? lines.yatay : lines.dikey) {
          if (!sums[E.SIZE]) continue; // bu satırda ya da sütunda değecek yer yok
          for (let from = 0; from + word.length <= E.SIZE; from++) {
            if (sums[from + word.length] === sums[from]) continue; // mevcut taşlara değmiyor
            if (!fits(word, letters, from, rackLetters)) continue;
            const placed = [];
            for (let i = 0, used = 0; i < word.length; i++) {
              if (letters[from + i]) continue;
              const tile = findTile(rackLetters, word[i], used), p = horiz ? { r: no, c: from + i, letter: word[i] } : { r: from + i, c: no, letter: word[i] };
              used |= 1 << tile;
              if (rackLetters[tile] === '*') p.joker = true;   // jokerin puanı 0
              placed.push(p);
            }
            if (!crossesOk(board, placed, horiz, common)) continue;
            const res = E.evaluateMove(board, placed);
            if (res.ok && res.words.every(w => common.has(w.word))) {
              candidates.push({ placed, score: res.score, words: res.words });
            }
          }
        }
      }
    }

    if (!candidates.length) return null;

    candidates.sort((a, b) => b.score - a.score);
    const pool = Math.min(topN, candidates.length);
    return candidates[Math.floor(Math.random() * pool)];
  }

  // Yaygın sözcüklerden raftaki harflerle kurulabilecekleri topla. Raftaki harf yetmezse eksik
  // harf tahtada duruyor olmalı (sözcük onun üstünden geçer; en çok 2 harf). Joker ('*') her harftir.
  // maxLen zorluk limitidir.
  function collectWords(rackLetters, board, common, maxLen) {
    const onBoard = new Set();
    for (const row of board) for (const c of row) if (c) onBoard.add(c.letter);

    const words = [];
    for (const word of common) {
      if (word.length >= 2 && word.length <= maxLen && canForm(word, rackLetters, onBoard)) words.push(word);
    }
    return words;
  }

  // Raftaki boş (kullanılmamış) bir taşın yeri: önce harfin kendisi, o yoksa joker; yoksa -1.
  // used: kullanılan taşların bit maskesi
  function findTile(rack, letter, used) {
    let joker = -1;
    for (let i = 0; i < rack.length; i++) {
      if (used & (1 << i)) continue;
      if (rack[i] === letter) return i;
      if (joker < 0 && rack[i] === '*') joker = i;
    }
    return joker;
  }

  function canForm(word, rack, onBoard) {
    let used = 0, missing = 0;
    for (let i = 0; i < word.length; i++) {
      const tile = findTile(rack, word[i], used);
      if (tile >= 0) used |= 1 << tile;
      else if (++missing > 2 || !onBoard.has(word[i])) return false;
    }
    return true;
  }

  // Tahtanın satırları (ya da sütunları): her karenin harfi ('' = boş) ve "değen kare" birikimli toplamı.
  // Değen kare: dolu ya da dolu kareye komşu olan (boş tahtada yalnız orta kare). Toplam sayesinde bir
  // aralığın mevcut taşlara değip değmediği tek çıkarmayla anlaşılır.
  function readLines(board, horiz, isEmpty) {
    const SZ = KelimelikEngine.SIZE, C = KelimelikEngine.CENTER, lines = [];
    const full = (r, c) => r >= 0 && c >= 0 && r < SZ && c < SZ && !!board[r][c];
    for (let no = 0; no < SZ; no++) {
      const letters = [], sums = [0];
      for (let k = 0; k < SZ; k++) {
        const r = horiz ? no : k, c = horiz ? k : no;
        const touch = isEmpty ? r === C && c === C
          : full(r, c) || full(r - 1, c) || full(r + 1, c) || full(r, c - 1) || full(r, c + 1);
        letters.push(full(r, c) ? board[r][c].letter : '');
        sums.push(sums[k] + (touch ? 1 : 0));
      }
      lines.push({ no, letters, sums });
    }
    return lines;
  }

  // Sözcük bu satırın "from" karesinden başlayınca oturuyor mu? Tahtadaki harfler uyuşmalı, boş kareler
  // raftan dolmalı (joker desteğiyle), en az bir taş konmalı.
  function fits(word, letters, from, rack) {
    const n = word.length;
    // Ucunda taş varsa tahtada daha uzun, başka bir sözcük oluşur
    if (letters[from - 1] || letters[from + n]) return false;
    for (let i = 0; i < n; i++) if (letters[from + i] && letters[from + i] !== word[i]) return false;
    let used = 0;
    for (let i = 0; i < n; i++) {
      if (letters[from + i]) continue;
      const tile = findTile(rack, word[i], used);
      if (tile < 0) return false;
      used |= 1 << tile;
    }
    return used !== 0;
  }

  // Yeni taşların öteki yönde oluşturduğu sözcükler yaygın mı? (puanlamadan önce ucuz eleme)
  function crossesOk(board, placed, horiz, common) {
    const SZ = KelimelikEngine.SIZE, dr = horiz ? 1 : 0, dc = horiz ? 0 : 1;
    const at = (r, c) => r >= 0 && c >= 0 && r < SZ && c < SZ && board[r][c] ? board[r][c].letter : '';
    return placed.every(p => {
      let w = p.letter;
      for (let r = p.r - dr, c = p.c - dc, l; (l = at(r, c)); r -= dr, c -= dc) w = l + w;
      for (let r = p.r + dr, c = p.c + dc, l; (l = at(r, c)); r += dr, c += dc) w += l;
      return w.length === 1 || common.has(w);
    });
  }

  // Kullanılan harfleri raftan çıkar (joker desteğiyle); yeni dizi döner
  function removeFromRack(rack, usedLetters) {
    const copy = rack.slice();
    for (const letter of usedLetters) {
      const idx = copy.indexOf(letter);
      if (idx !== -1) { copy.splice(idx, 1); }
      else {
        const ji = copy.indexOf('*');
        if (ji !== -1) copy.splice(ji, 1);
      }
    }
    return copy;
  }

  return { findBestMove, removeFromRack };
})();
