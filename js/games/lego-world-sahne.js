/* ============================================
   LegoSahne — Lego Dünyası'nın 3B sahnesi (three.js r128)
   --------------------------------------------
   Modeller Blender'dan gelir (tools/blender/oyunlar/lego-world.py → assets/models/lego-world/*.glb; dokular js/gorsel/lego-world.js).
   Kural, puan ve ses burada YOK: oyun modülü yerleri verir, "şu parça alındı / şu bina tamir edildi" der, sahne canlandırır.

     const S = LegoSahne.kur(kap, plan);     // plan: { boy, binalar: [{ ad, x, z }], parcalar: [{ x, z, renk }], sus: [{ ad, x, z, don, k }] }
     await S.hazir                           // modeller indi, kasaba kuruldu (indirilemezse reddeder)
     S.kare(dt, { x, z, yon, yuru })         // her karede bir kez: oyuncunun yeri ve yönü
     S.parcaAl(i) · S.tamirEt(i) · S.sevin()
     S.ekran(x, y, z)                        // dünya noktasının ekrandaki yeri {x, y} (parçacık efekti için)
     S.kapat()

   Bina modelleri kat kattır: <ad>_0 hep durur (yarım kalmış hâl), <ad>_1.. tamir edilince sırayla yerine oturur.
   ============================================ */
'use strict';

/* global THREE, OyunGorsel */
window.LegoSahne = (() => {
    const YOL = 'assets/models/lego-world/', SURUM = '?v=1';   // model dosyası değişince sürümü artır (Vercel bir hafta önbellekler)
    const GOK = 0xbfe6f5;
    const OBEK = 16;                          // süsler bu boyda karelere bölünür: ekran dışındaki öbek hiç çizilmez
    const KAMERA = { y: 12.6, z: 12.4 };
    // Tamir bekleyen binanın yanındaki eşyalar: [model, x, z, yön (derece)], bina merkezine göre
    const ONU = (z) => [['iskele', 1.15, z - 0.35, 0], ['kasa', -1.35, z + 0.32, 14], ['bariyer', 0.05, z + 0.42, 0], ['koni', -2.05, z + 0.35, 0], ['koni', 1.95, z + 0.42, 20]];
    const SANTIYE = {
        okul: ONU(1.95), hastane: ONU(1.95), itfaiye: ONU(2.05), kutuphane: ONU(2.05),
        park: [['iskele', 0.35, -1.0, 0], ['kasa', 1.3, 2.4, 14], ['bariyer', -0.2, 2.45, 0], ['koni', -1.5, 2.45, 0], ['koni', 2.1, 2.4, 20]],
        kopru: [['iskele', 0, 0, 0], ['kasa', -1.75, 2.45, 14], ['bariyer', 0, 2.75, 0], ['koni', -1.05, 2.65, 0], ['koni', 1.05, 2.65, 20]],
    };
    const KAT = { okul: 6, hastane: 6, itfaiye: 6, kutuphane: 6, park: 4, kopru: 6 };
    const TEPE = { okul: 4.0, hastane: 3.6, itfaiye: 3.7, kutuphane: 3.7, park: 3.0, kopru: 3.0 };   // tamir işaretinin yüksekliği
    const CARK = { x: 0.35, y: 2.12, z: -1.12, r: 1.38 };                                            // dönme dolabın merkezi (park modelinde)
    const KABIN = [0xe8483a, 0x2f8fe0, 0xfbc62a, 0x36b85c];

    // Görüntü kademeleri: kare hızı düştükçe bir sonrakine geçilir (hafiflet). oran: çözünürlük, golge: gölge dokusu, uzak: ormanın arka sıraları
    const KADEME = [{ oran: 2, golge: 2048, uzak: true }, { oran: 1.25, golge: 1024, uzak: true }, { oran: 1, golge: 1024, uzak: true }, { oran: 1, golge: 0, uzak: true }, { oran: 0.75, golge: 0, uzak: false }, { oran: 0.55, golge: 0, uzak: false }];
    let kademe = 0;                           // bölümden bölüme hatırlanır

    // Ekran kartı yoksa (WebGL'i işlemci çiziyorsa) baştan yalın malzemeyle, gölgesiz açılır
    let kartsiz = null;
    function kartsizMi() {
        if (kartsiz === null) {
            try {
                const g = document.createElement('canvas').getContext('webgl'), e = g.getExtension('WEBGL_debug_renderer_info');
                kartsiz = /swiftshader|llvmpipe|software|basic render/i.test(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER));
                const k = g.getExtension('WEBGL_lose_context');
                if (k) k.loseContext();
            } catch (e) { kartsiz = false; }
            if (kartsiz) kademe = KADEME.length - 1;
        }
        return kartsiz;
    }

    // Modeller bölümden bölüme yeniden indirilip çözülmesin
    let kasaba = null, zipModel = null;

    function indir(ad) {
        return new Promise((tamam, hata) => new THREE.GLTFLoader().load(YOL + ad + SURUM, tamam, undefined, () => hata(new Error('Model yüklenemedi: ' + ad))));
    }
    function modeller() {
        if (!kasaba) {
            kasaba = indir('kasaba.glb').then((g) => {
                const M = {};
                g.scene.traverse((o) => { if (o.isMesh) M[o.name || o.parent.name] = o.geometry; });
                return M;
            });
            kasaba.catch(() => { kasaba = null; });
        }
        if (!zipModel) {
            zipModel = indir('zip.glb');
            zipModel.catch(() => { zipModel = null; });
        }
        return Promise.all([kasaba, zipModel]);
    }

    const sek = (t) => {                      // yere düşen blok: iki küçük sekme
        if (t < 0.55) return (t / 0.55) ** 2;
        if (t < 0.82) return 1 - 0.10 * (1 - ((t - 0.685) / 0.135) ** 2);
        return 1 - 0.025 * (1 - ((t - 0.91) / 0.09) ** 2);
    };

    function kur(kap, plan) {
        const Y = plan.boy / 2, sade = matchMedia('(prefers-reduced-motion: reduce)').matches, yalin = kartsizMi();
        const sahne = new THREE.Scene();
        sahne.background = new THREE.Color(GOK).convertSRGBToLinear();
        sahne.fog = new THREE.Fog(sahne.background, 34, 66);
        const kamera = new THREE.PerspectiveCamera(50, 1, 0.5, 90);
        const cizer = new THREE.WebGLRenderer({ antialias: !yalin, powerPreference: 'high-performance' });
        cizer.outputEncoding = THREE.sRGBEncoding;
        cizer.shadowMap.type = THREE.PCFSoftShadowMap;
        kap.appendChild(cizer.domElement);

        const atilacak = [];                  // kapanışta GPU'dan silinecekler
        const at = (o) => { atilacak.push(o); return o; };
        const uzaktakiler = [];               // hafif kademelerde çizilmeyen orman öbekleri
        let kapandi = false, zaman = 0;

        // ---------------------------------------------------------------- ışık
        sahne.add(new THREE.HemisphereLight(0xfff6e6, 0x9cc98a, 0.54));
        const gunes = new THREE.DirectionalLight(0xfff0d8, 0.70);
        const GUNES = new THREE.Vector3(-9, 20, 11);
        const golge = gunes.shadow, GY = 20;
        gunes.castShadow = true;
        Object.assign(golge.camera, { left: -GY, right: GY, top: GY, bottom: -GY, near: 2, far: 60 });
        golge.bias = -0.0004;
        golge.normalBias = 0.03;
        sahne.add(gunes, gunes.target);
        if (!yalin) try {                     // plastik parlaklık için küçük bir "oda": açık gökyüzü ve iki pencere
            const oda = new THREE.Scene(), P = new THREE.PMREMGenerator(cizer);
            const levha = (r, k, x, y, z, w, h) => {
                const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(r).multiplyScalar(k), side: THREE.DoubleSide }));
                m.position.set(x, y, z); m.lookAt(0, 0, 0); oda.add(m);
            };
            oda.background = new THREE.Color(0x8fb4c4).convertSRGBToLinear();
            levha(0xffffff, 3, -6, 9, 6, 7, 5); levha(0xffffff, 1.6, 8, 6, -3, 4, 7); levha(0x6fae5c, 0.5, 0, -7, 0, 30, 30);
            sahne.environment = at(P.fromScene(oda, 0.03)).texture;
            oda.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
            P.dispose();
        } catch (e) { /* ortam haritası olmadan da çalışır */ }

        // ---------------------------------------------------------------- malzemeler
        // Zıp bir şeyin arkasına geçince önündeki bloklar onun çevresinde seyrek noktalarla açılır (her modelde aynı ek)
        const delik = { uDelik: { value: new THREE.Vector4(0, 0, 0, 0) }, uYari: { value: 1 } };   // x, y: ekran pikseli; z: Zıp'ın uzaklığı; w: 0..1 açıklık
        const delikli = (s) => {
            Object.assign(s.uniforms, delik);
            s.vertexShader = 'varying float vUzak;\n' + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\nvUzak = -mvPosition.z;');
            s.fragmentShader = 'uniform vec4 uDelik; uniform float uYari; varying float vUzak;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
                if (uDelik.w > 0.01 && vUzak < uDelik.z - 0.9) {
                    float r = length(gl_FragCoord.xy - uDelik.xy) / (uYari * uDelik.w);
                    vec2 p = mod(floor(gl_FragCoord.xy), 4.0);
                    float e = mod(p.x * 5.0 + p.y * 3.0 + mod(p.x * p.y, 2.0) * 8.0, 16.0) / 16.0;
                    if (r < 0.62 + 0.38 * e) discard;
                }`);
        };
        // r128 aynı malzemeyi tekil, çoğaltılmış ve boyanmış çoğaltılmış modeller arasında paylaştıramıyor (renkler kayboluyor): üç kopya
        const malzeme = (ortakAyar, parlak) => at(yalin ? new THREE.MeshLambertMaterial(ortakAyar) : new THREE.MeshStandardMaterial({ ...ortakAyar, metalness: 0, ...parlak }));
        const plastikYap = () => {
            const m = malzeme({ vertexColors: true }, { roughness: 0.42, envMapIntensity: 0.42 });
            m.onBeforeCompile = delikli;
            return m;
        };
        const plastik = plastikYap(), plastikCok = plastikYap(), plastikRenkli = plastikYap();
        const doku = (ad) => {
            const t = at(new THREE.TextureLoader().load(OyunGorsel.yol('lego-world', ad)));
            t.encoding = THREE.sRGBEncoding;
            t.wrapS = t.wrapT = THREE.RepeatWrapping;
            t.anisotropy = yalin ? 1 : Math.min(8, cizer.capabilities.getMaxAnisotropy());
            return t;
        };

        // ---------------------------------------------------------------- zemin
        // Dünya ölçüsünde doku: 1 karo = 2 birim. ton: köşe rengi (geniş çayır tekdüze görünmesin)
        function yuzey(x0, z0, x1, z1, y, mal, adim, ton) {
            const nx = Math.max(1, Math.round((x1 - x0) / adim)), nz = Math.max(1, Math.round((z1 - z0) / adim));
            const g = at(new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz)).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2);
            const p = g.attributes.position, uv = g.attributes.uv, r = new Float32Array(p.count * 3);
            for (let i = 0; i < p.count; i++) {
                const x = p.getX(i), z = p.getZ(i), t = ton ? ton(x, z) : 1;
                uv.setXY(i, x / 2, -z / 2);
                r.set([t, t, t * 0.96], i * 3);
            }
            g.setAttribute('color', new THREE.BufferAttribute(r, 3));
            const m = new THREE.Mesh(g, mal);
            m.receiveShadow = true;
            sahne.add(m);
        }
        const cimMal = malzeme({ map: doku('cim'), vertexColors: true }, { roughness: 0.62, envMapIntensity: 0.25 });
        const yolMal = malzeme({ map: doku('yol'), vertexColors: true }, { roughness: 0.85, envMapIntensity: 0.2 });
        const D = Y + 46;
        yuzey(-D, -D, D, D, 0, cimMal, 2.5, (x, z) => {
            const dis = Math.max(Math.abs(x), Math.abs(z)) > Y ? 0.86 : 1;                             // çitin dışı bir ton koyu: oyun alanı seçilsin
            return dis * (1.0 + 0.055 * Math.sin(x * 0.31 + 1.3) * Math.cos(z * 0.27) + 0.045 * Math.sin(x * 0.13 - z * 0.19));
        });
        yuzey(-1.5, -D, 1.5, D, 0.02, yolMal, 6);
        yuzey(-D, -1.5, -1.5, 1.5, 0.02, yolMal, 6);
        yuzey(1.5, -1.5, D, 1.5, 0.02, yolMal, 6);

        // ---------------------------------------------------------------- modeller
        let M = null, zip = null, zipLeke = null, parcaKume = null, halkaKume = null;
        const binalar = plan.binalar.map((b) => ({ ...b, tamir: false, kat: [], santiye: [], isaret: null, basla: -1 }));
        const parcalar = plan.parcalar.map((p, i) => ({ ...p, faz: i * 1.7, al: -1 }));
        const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), E = new THREE.Euler(), v = new THREE.Vector3(), o3 = new THREE.Vector3();

        // Aynı modelden çok sayıda: öbek öbek InstancedMesh
        function dik(ad, yerler, golgeli, uzak) {
            const G = M[ad], obek = {};
            if (!G || !yerler.length) return;
            yerler.forEach((y) => { const k = Math.floor(y.x / OBEK) + ',' + Math.floor(y.z / OBEK); (obek[k] = obek[k] || []).push(y); });
            Object.values(obek).forEach((L) => {
                const g = at(new THREE.BufferGeometry());                                              // köşeler ortak, sınır küresi öbeğin
                Object.keys(G.attributes).forEach((a) => g.setAttribute(a, G.attributes[a]));
                g.setIndex(G.index);
                const k = new THREE.InstancedMesh(g, plastikCok, L.length), kutu = new THREE.Box3();
                L.forEach((y, i) => {
                    m4.compose(v.set(y.x, y.y || 0, y.z), q.setFromEuler(E.set(0, y.don || 0, 0)), o3.set((y.k || 1) * (y.kx || 1), y.k || 1, y.k || 1));
                    k.setMatrixAt(i, m4);
                    kutu.expandByPoint(v);
                });
                g.boundingSphere = kutu.getBoundingSphere(new THREE.Sphere());
                g.boundingSphere.radius += 3.2;
                k.castShadow = !!golgeli;
                k.receiveShadow = true;
                if (uzak) uzaktakiler.push(k);
                sahne.add(k);
            });
        }
        const tane = (ad, x, y, z, don) => {
            const o = new THREE.Mesh(M[ad], plastik);
            o.position.set(x, y, z);
            o.rotation.y = don || 0;
            o.castShadow = o.receiveShadow = true;
            sahne.add(o);
            return o;
        };

        function kasabaKur() {
            // yol kenarı taşları ve çit
            const tas = [], cit = [], engel = [];
            for (let i = 0; i < Y + 26; i++) {
                for (const a of [-1, 1]) {
                    for (const b of [-1, 1]) {
                        const u = a * (2.12 + i);
                        tas.push({ x: u, z: b * 1.6 }, { x: b * 1.6, z: u, don: Math.PI / 2 });
                    }
                }
            }
            const L = Y - 0.35, bas = 1.75, n = Math.round((L - bas) / 2), k = (L - bas) / (2 * n);
            for (let i = 0; i < n; i++) {
                for (const a of [-1, 1]) {
                    const u = a * (bas + (2 * i + 1) * k);
                    cit.push({ x: u, z: -L, kx: k }, { x: u, z: L, kx: k, don: Math.PI }, { x: -L, z: u, kx: k, don: Math.PI / 2 }, { x: L, z: u, kx: k, don: -Math.PI / 2 });
                }
            }
            for (const a of [-0.78, 0.78]) engel.push({ x: a, z: -L }, { x: a, z: L }, { x: -L, z: a, don: Math.PI / 2 }, { x: L, z: a, don: Math.PI / 2 });
            dik('kaldirim', tas);
            dik('cit', cit, true);
            dik('bariyer', engel, true);

            // çitin dışındaki orman: yakında sık, uzakta seyrek; yolun devamı ve güneyde görüşün önü açık kalır
            const orman = { agac_a: [], agac_b: [], agac_c: [], cali: [] }, arka = { agac_a: [], agac_b: [], agac_c: [] };
            let tohum = 7;
            const r = () => { tohum = (tohum * 16807) % 2147483647; return tohum / 2147483647; };
            for (const [uz, ara, kay] of [[1.7, 2.3, 0.5], [4.2, 2.7, 0.9], [7.4, 3.2, 1.2], [11.4, 3.9, 1.6], [16.5, 4.8, 2]]) {
                const R = Y + uz;
                for (let u = -R; u < R; u += ara) {
                    for (const [x, z] of [[u, -R], [R, u], [-u, R], [-R, -u]]) {
                        const X = x + (r() - 0.5) * kay, Z = z + (r() - 0.5) * kay, s = r();
                        if (Math.abs(X) < 2.6 || Math.abs(Z) < 2.6) continue;
                        if (Z > Y && uz > 8) continue;                                                 // kameranın arkası
                        const ad = Z > Y && uz < 4 ? 'cali' : s < 0.45 ? 'agac_b' : s < 0.85 ? 'agac_a' : 'agac_c';
                        (uz > 7 ? arka : orman)[ad].push({ x: X, z: Z, don: r() * 6.3, k: 0.95 + r() * 0.45 });
                    }
                }
            }
            Object.keys(orman).forEach((ad) => dik(ad, orman[ad], false));
            Object.keys(arka).forEach((ad) => dik(ad, arka[ad], false, true));
            const G = Object.values(orman).concat(Object.values(arka)).flat();   // uzaktaki ağaca gerçek gölge yerine yerde koyu leke: ucuz
            const leke = new THREE.InstancedMesh(at(new THREE.CircleGeometry(0.85, 18)).rotateX(-Math.PI / 2), at(new THREE.MeshBasicMaterial({ color: 0x1d5a22, transparent: true, opacity: 0.26, depthWrite: false })), G.length);
            G.forEach((y, i) => leke.setMatrixAt(i, m4.compose(v.set(y.x + 0.34 * y.k, 0.03, y.z - 0.3 * y.k), q.identity(), o3.set(y.k * 1.15, 1, y.k * 0.85))));
            leke.frustumCulled = false;
            sahne.add(leke);

            const sus = {};
            plan.sus.forEach((s) => (sus[s.ad] = sus[s.ad] || []).push(s));
            Object.keys(sus).forEach((ad) => dik(ad, sus[ad], true));
        }

        function binaKur(b) {
            for (let i = 0; i < KAT[b.ad]; i++) {
                const o = tane(b.ad + '_' + i, b.x, 0, b.z);
                o.visible = i === 0;
                b.kat.push(o);
            }
            if (b.ad === 'park') {
                b.cark = tane('park_cark', b.x + CARK.x, CARK.y, b.z + CARK.z);
                b.kabin = new THREE.InstancedMesh(M.park_kabin, plastikRenkli, 8);
                b.kabin.frustumCulled = false;
                b.kabin.castShadow = true;
                for (let i = 0; i < 8; i++) b.kabin.setColorAt(i, new THREE.Color(KABIN[i % 4]).convertSRGBToLinear());
                sahne.add(b.kabin);
                b.cark.visible = b.kabin.visible = false;
                b.kat.push(b.cark);
            }
            SANTIYE[b.ad].forEach(([ad, x, z, d]) => b.santiye.push(tane(ad, b.x + x, 0, b.z + z, d * Math.PI / 180)));
            b.isaret = new THREE.Sprite(at(isaretMal.clone()));
            b.isaret.scale.set(1.24, 1.5, 1);
            b.isaret.center.set(0.5, 0);
            b.isaret.renderOrder = 5;
            sahne.add(b.isaret);
        }
        const isaretMal = at(new THREE.SpriteMaterial({ map: doku('tamir'), depthTest: false, depthWrite: false, fog: false }));
        isaretMal.map.wrapS = isaretMal.map.wrapT = THREE.ClampToEdgeWrapping;

        function parcaKur() {
            const n = parcalar.length;
            parcaKume = new THREE.InstancedMesh(M.parca, plastikRenkli, n);
            halkaKume = new THREE.InstancedMesh(at(new THREE.RingGeometry(0.46, 0.62, 28)).rotateX(-Math.PI / 2), at(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false })), n);
            parcaKume.castShadow = true;
            parcalar.forEach((p, i) => parcaKume.setColorAt(i, new THREE.Color(p.renk).convertSRGBToLinear()));
            for (const k of [parcaKume, halkaKume]) { k.frustumCulled = false; sahne.add(k); }
        }

        function zipKur(g) {
            const kok = g.scene, mik = new THREE.AnimationMixer(kok), H = {};
            kok.traverse((o) => {
                if (!o.isMesh) return;
                o.castShadow = o.receiveShadow = true;
                o.frustumCulled = false;
                o.material = malzeme({ vertexColors: true, skinning: true }, { roughness: 0.62, envMapIntensity: 0.35 });
                atilacak.push(o.geometry);
                if (o.skeleton) atilacak.push(o.skeleton);
            });
            g.animations.forEach((a) => { H[a.name] = mik.clipAction(a); });
            H.sevin.setLoop(THREE.LoopOnce);
            H.yuru.timeScale = 1.55;
            H.dur.play();
            sahne.add(kok);
            zipLeke = new THREE.Mesh(at(new THREE.CircleGeometry(0.52, 20)).rotateX(-Math.PI / 2), at(new THREE.MeshBasicMaterial({ color: 0x1b3a18, transparent: true, opacity: 0.3, depthWrite: false })));
            zipLeke.position.y = 0.035;
            kok.add(zipLeke);
            zip = { kok, mik, H, simdi: 'dur', sevin: 0 };
        }
        function oynat(ad) {
            if (!zip || zip.simdi === ad) return;
            zip.H[zip.simdi].fadeOut(0.14);
            zip.H[ad].reset().fadeIn(0.14).play();
            zip.simdi = ad;
        }

        const hazir = modeller().then(([k, z]) => {
            if (kapandi) return;
            M = k;
            Object.values(M).forEach((g) => atilacak.push(g));
            kasabaKur();
            binalar.forEach(binaKur);
            parcaKur();
            zipKur(z);
            kademeUygula();
        });

        // ---------------------------------------------------------------- her kare
        const bak = new THREE.Vector3(), hedef = new THREE.Vector3();
        let ilk = true, acik = 0;

        // Kameradan Zıp'a giden çizgiyi bir bina ya da ağaç kesiyor mu?
        function arkada(x, z, liste) {
            return liste.some((b) => {
                const s0 = b.z - b.d - z;                                                            // engelin arka yüzü Zıp'ın ne kadar önünde
                return s0 > -0.2 && s0 < (b.h - 0.4) * 1.05 && Math.abs(x - b.x) < b.w + 0.35;
            });
        }

        function kare(dt, o) {
            zaman += dt;
            if (zip) {
                zip.kok.position.set(o.x, 0.02, o.z);
                zip.kok.rotation.y = o.yon;
                if (zip.sevin > 0) zip.sevin -= dt;
                oynat(o.yuru ? 'yuru' : zip.sevin > 0 ? 'sevin' : 'dur');
                zip.mik.update(dt);
            }
            // kamera
            hedef.set(o.x, KAMERA.y, o.z + KAMERA.z);
            if (ilk) { kamera.position.copy(hedef); bak.set(o.x, 1, o.z); ilk = false; }
            const k = 1 - Math.exp(-5.5 * dt);
            kamera.position.lerp(hedef, k);
            bak.lerp(v.set(o.x, 1, o.z), Math.min(1, k * 1.5));
            kamera.lookAt(bak);
            kamera.updateMatrixWorld();

            // gölge kutusu Zıp'la gezer; doku pikseline oturtulur ki gölgeler titremesin
            const px = 2 * GY / golge.mapSize.x * 4;
            gunes.target.position.set(Math.round(o.x / px) * px, 0, Math.round((o.z - 4) / px) * px);
            gunes.position.copy(gunes.target.position).add(GUNES);

            // binanın arkasındaki Zıp görünsün
            acik += ((arkada(o.x, o.z, plan.kapatan) ? 1 : 0) - acik) * Math.min(1, dt * 9);
            v.set(o.x, 0.95, o.z);
            const uz = v.clone().applyMatrix4(kamera.matrixWorldInverse).z;
            v.project(kamera);
            const en = cizer.domElement.width, boy = cizer.domElement.height;
            delik.uDelik.value.set((v.x + 1) / 2 * en, (v.y + 1) / 2 * boy, -uz, acik);
            delik.uYari.value = boy * 0.13;

            if (M) canlandir(dt);
            cizer.render(sahne, kamera);
        }

        function canlandir(dt) {
            parcalar.forEach((p, i) => {
                let x = p.x, z = p.z, y = 0.12 + (sade ? 0 : 0.10 * Math.sin(zaman * 3 + p.faz)), s = 1;
                if (p.al >= 0) {                                                                      // alınan parça Zıp'ın çantasına uçar
                    p.al = Math.min(1, p.al + dt / 0.26);
                    s = 1 - p.al * p.al;
                    const zk = zip.kok.position;
                    x += (zk.x - x) * p.al; z += (zk.z - z) * p.al; y += 1.5 * Math.sin(p.al * Math.PI * 0.7);
                    if (p.al >= 1) s = 0;
                }
                m4.compose(v.set(x, y, z), q.setFromEuler(E.set(0, zaman * 1.3 + p.faz, 0)), o3.setScalar(s || 1e-4));
                parcaKume.setMatrixAt(i, m4);
                const h = p.al >= 0 ? 1e-4 : 1 + 0.07 * Math.sin(zaman * 3 + p.faz);
                m4.compose(v.set(p.x, 0.045, p.z), q.identity(), o3.setScalar(h));
                halkaKume.setMatrixAt(i, m4);
            });
            parcaKume.instanceMatrix.needsUpdate = halkaKume.instanceMatrix.needsUpdate = true;

            binalar.forEach((b) => {
                if (b.isaret) b.isaret.material.opacity += ((arkada(zip.kok.position.x, zip.kok.position.z, [{ x: b.x, z: b.z, w: 2.3, d: 2, h: 5 }]) ? 0.3 : 1) - b.isaret.material.opacity) * Math.min(1, dt * 9);
                if (b.isaret) b.isaret.position.set(b.x, TEPE[b.ad] - 0.9 + (sade ? 0 : 0.12 * Math.sin(zaman * 2.4 + b.x)), b.z + 0.6);
                if (b.basla >= 0) {                                                                   // katlar sırayla iner
                    b.basla += dt;
                    let bitti = true;
                    b.kat.forEach((o, i) => {
                        if (i === 0) return;
                        const t = sade ? 1 : Math.max(0, Math.min(1, (b.basla - 0.10 - (i - 1) * 0.085) / 0.42));
                        o.visible = t > 0;
                        o.position.y = (o === b.cark ? CARK.y : 0) + (1 - sek(t)) * 3.2;
                        if (t < 1) bitti = false;
                    });
                    b.santiye.forEach((o) => { const s = Math.max(0, 1 - b.basla / 0.22); o.visible = s > 0; o.scale.setScalar(s || 1); });
                    if (bitti) b.basla = -1;
                }
                if (b.cark && b.cark.visible) {
                    if (!sade) b.cark.rotation.z -= dt * 0.35;
                    b.kabin.visible = true;
                    for (let i = 0; i < 8; i++) {
                        const a = b.cark.rotation.z + i * Math.PI / 4;
                        m4.makeTranslation(b.x + CARK.x + CARK.r * Math.cos(a), b.cark.position.y + CARK.r * Math.sin(a), b.z + CARK.z);
                        b.kabin.setMatrixAt(i, m4);
                    }
                    b.kabin.instanceMatrix.needsUpdate = true;
                }
            });
        }

        function boyut() {
            const w = kap.clientWidth, h = kap.clientHeight;
            if (!w || !h) return;
            kamera.aspect = w / h;
            kamera.fov = w < h ? 58 : 50;                                                             // dik telefonda yanlar da görünsün
            kamera.updateProjectionMatrix();
            cizer.setPixelRatio(oran());
            cizer.setSize(w, h);
        }
        const oran = () => Math.min(window.devicePixelRatio || 1, KADEME[kademe].oran);
        function kademeUygula() {
            const K = KADEME[kademe], var_ = K.golge > 0;
            if (cizer.shadowMap.enabled !== var_) {
                cizer.shadowMap.enabled = var_;
                sahne.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
            }
            if (var_ && golge.mapSize.x !== K.golge) {
                golge.mapSize.set(K.golge, K.golge);
                if (golge.map) { golge.map.dispose(); golge.map = null; }
            }
            uzaktakiler.forEach((o) => { o.visible = K.uzak; });
            if (zipLeke) zipLeke.visible = !var_;
            boyut();
        }
        kademeUygula();

        return {
            hazir, kare, boyut,
            tuval: cizer.domElement,
            cizgiler: () => cizer.info.render,
            // Ağır gelen cihazda bir kademe aşağı iner (bu cihazda fark yaratmayan kademeyi atlar); inecek yer kalmadıysa false
            hafiflet() {
                const once = JSON.stringify([oran(), KADEME[kademe].golge, KADEME[kademe].uzak]);
                while (kademe < KADEME.length - 1) {
                    kademe++;
                    if (JSON.stringify([oran(), KADEME[kademe].golge, KADEME[kademe].uzak]) !== once) { kademeUygula(); return true; }
                }
                return false;
            },
            parcaAl(i) { parcalar[i].al = 0; },
            tamirEt(i) {
                const b = binalar[i];
                b.basla = 0;
                if (b.isaret) { sahne.remove(b.isaret); b.isaret = null; }
            },
            sevin() { if (zip) { zip.sevin = 0.72; if (zip.simdi === 'sevin') zip.H.sevin.reset().play(); } },
            ekran(x, y, z) {
                const r = cizer.domElement.getBoundingClientRect();
                v.set(x, y, z).project(kamera);
                return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
            },
            kapat() {
                kapandi = true;
                if (zip) { zip.mik.stopAllAction(); zip.mik.uncacheRoot(zip.kok); zip.kok.remove(zipLeke); }   // model bir sonraki bölümde yeniden kullanılır
                sahne.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
                atilacak.forEach((o) => o.dispose());
                if (golge.map) golge.map.dispose();
                cizer.dispose();
                // WebGL bağlamını hemen bırak: hub↔oyun geçişlerinde bağlam birikip tarayıcı sınırına dayanıyordu
                try { cizer.forceContextLoss(); } catch (e) { /* desteklemeyen tarayıcı */ }
                cizer.domElement.remove();
            },
        };
    }

    return { kur };
})();
