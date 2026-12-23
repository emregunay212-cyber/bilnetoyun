/* Ateş & Buz — sayfanın giriş betiği (index.html'de satır içi betik yok: tests/edu-kit.spec.js CSP provası) */
import { basla } from './oyun.js';

basla().catch((e) => console.error('Ateş & Buz başlatılamadı:', e));
