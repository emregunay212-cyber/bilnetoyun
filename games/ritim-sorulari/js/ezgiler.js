/* Ritim Soruları: 16 şarkının ezgisi (telifsiz halk ve çocuk ezgileri; kaynağı her şarkının yanında).
   olcu: 12 ölçü; 'C4' bir vuruş, 'C4:2' iki vuruş, 'C4:.5' yarım vuruş. vurus: ölçüdeki vuruş sayısı. */
/* global module */
(function (kok, kur) {
    if (typeof module === 'object' && module.exports) module.exports = kur();
    else kok.RitimEzgiler = kur();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';
    return {
        // Ah ! vous dirai-je, maman (Fransız halk ezgisi, 18. yy)
        '1-1': { ad: 'Parla Küçük Yıldız', vurus: 4, bpm: 100, olcu: [
            'C4 C4 G4 G4', 'A4 A4 G4:2', 'F4 F4 E4 E4', 'D4 D4 C4:2', 'G4 G4 F4 F4', 'E4 E4 D4:2',
            'G4 G4 F4 F4', 'E4 E4 D4:2', 'C4 C4 G4 G4', 'A4 A4 G4:2', 'F4 F4 E4 E4', 'D4 D4 C4:2',
        ] },
        // Mary Had a Little Lamb (Lowell Mason, 1831)
        '1-2': { ad: 'Küçük Kuzu', vurus: 4, bpm: 104, olcu: [
            'E4 D4 C4 D4', 'E4 E4 E4:2', 'D4 D4 D4:2', 'E4 G4 G4:2', 'E4 D4 C4 D4', 'E4 E4 E4 E4',
            'D4 D4 E4 D4', 'C4:4', 'E4 D4 C4 D4', 'E4 E4 E4 E4', 'D4 D4 E4 D4', 'C4:4',
        ] },
        // Alle meine Entchen (Alman halk ezgisi, 19. yy)
        '1-3': { ad: 'Ördekler Suda', vurus: 4, bpm: 108, olcu: [
            'C4 D4 E4 F4', 'G4:2 G4:2', 'A4 A4 A4 A4', 'G4:4', 'F4 F4 F4 F4', 'E4:2 E4:2',
            'D4 D4 D4 D4', 'C4:4', 'F4 F4 F4 F4', 'E4:2 E4:2', 'D4 D4 D4 D4', 'C4:4',
        ] },
        // Kuckuck, Kuckuck (Avusturya halk ezgisi, 19. yy)
        '1-4': { ad: 'Guguk Kuşu', vurus: 3, bpm: 112, olcu: [
            'G4 E4:2', 'G4 E4:2', 'D4 C4 D4', 'C4:3', 'D4 D4 E4', 'F4:2 D4',
            'E4 E4 F4', 'G4:2 E4', 'G4 E4:2', 'G4 E4:2', 'D4 C4 D4', 'C4:3',
        ] },
        // Frère Jacques (Fransız halk ezgisi, 18. yy)
        '2-1': { ad: 'Günaydın Çanları', vurus: 4, bpm: 108, olcu: [
            'C4 D4 E4 C4', 'C4 D4 E4 C4', 'E4 F4 G4:2', 'E4 F4 G4:2', 'G4:.5 A4:.5 G4:.5 F4:.5 E4 C4', 'G4:.5 A4:.5 G4:.5 F4:.5 E4 C4',
            'C4 G3 C4:2', 'C4 G3 C4:2', 'C4 D4 E4 C4', 'E4 F4 G4:2', 'G4:.5 A4:.5 G4:.5 F4:.5 E4 C4', 'C4 G3 C4:2',
        ] },
        // London Bridge (İngiliz halk ezgisi)
        '2-2': { ad: 'Köprü Şarkısı', vurus: 4, bpm: 112, olcu: [
            'G4:1.5 A4:.5 G4 F4', 'E4 F4 G4:2', 'D4 E4 F4:2', 'E4 F4 G4:2', 'G4:1.5 A4:.5 G4 F4', 'E4 F4 G4:2',
            'D4:2 G4:2', 'E4 C4:3', 'G4:1.5 A4:.5 G4 F4', 'E4 F4 G4:2', 'D4:2 G4:2', 'E4 C4:3',
        ] },
        // Hänschen klein (Alman halk ezgisi, 19. yy)
        '2-3': { ad: 'Minik Gezgin', vurus: 4, bpm: 112, olcu: [
            'G4 E4 E4:2', 'F4 D4 D4:2', 'C4 D4 E4 F4', 'G4 G4 G4:2', 'D4 D4 D4 D4', 'D4 E4 F4:2',
            'E4 E4 E4 E4', 'E4 F4 G4:2', 'G4 E4 E4:2', 'F4 D4 D4:2', 'C4 E4 G4 G4', 'C4:4',
        ] },
        // Old MacDonald (geleneksel)
        '2-4': { ad: 'Çiftlik Şarkısı', vurus: 4, bpm: 116, olcu: [
            'C4 C4 C4 G3', 'A3 A3 G3:2', 'E4 E4 D4 D4', 'C4:4', 'G3:.5 G3:.5 C4 C4 C4', 'G3:.5 G3:.5 C4 C4 C4',
            'C4:.5 C4:.5 C4 C4:.5 C4:.5 C4', 'C4:.5 C4:.5 C4:.5 C4:.5 C4 C4', 'C4 C4 C4 G3', 'A3 A3 G3:2', 'E4 E4 D4 D4', 'C4:4',
        ] },
        // Row, Row, Row Your Boat (E. O. Lyte, 1881)
        '3-1': { ad: 'Kürek Çek', vurus: 2, bpm: 72, olcu: [
            'C4 C4', 'C4:.67 D4:.33 E4', 'E4:.67 D4:.33 E4:.67 F4:.33', 'G4:2', 'C5:.34 C5:.33 C5:.33 G4:.34 G4:.33 G4:.33', 'E4:.34 E4:.33 E4:.33 C4:.34 C4:.33 C4:.33',
            'G4:.67 F4:.33 E4:.67 D4:.33', 'C4:2', 'C5:.34 C5:.33 C5:.33 G4:.34 G4:.33 G4:.33', 'E4:.34 E4:.33 E4:.33 C4:.34 C4:.33 C4:.33', 'G4:.67 F4:.33 E4:.67 D4:.33', 'C4:2',
        ] },
        // Au clair de la lune (Fransız halk ezgisi, 18. yy)
        '3-2': { ad: 'Ay Işığında', vurus: 4, bpm: 116, olcu: [
            'C4 C4 C4 D4', 'E4:2 D4:2', 'C4 E4 D4 D4', 'C4:4', 'D4 D4 D4 D4', 'A3:2 A3:2',
            'D4 C4 B3 A3', 'G3:4', 'C4 C4 C4 D4', 'E4:2 D4:2', 'C4 E4 D4 D4', 'C4:4',
        ] },
        // This Old Man (İngiliz halk ezgisi)
        '3-3': { ad: 'İhtiyar Davulcu', vurus: 4, bpm: 116, olcu: [
            'G4 E4 G4:2', 'G4 E4 G4:2', 'A4 G4 F4 E4', 'D4 E4 F4 E4:.5 F4:.5', 'G4 C4 C4:.5 C4:.5 C4', 'C4:.5 D4:.5 E4:.5 F4:.5 G4:2',
            'G4 D4 D4 F4', 'E4 D4 C4:2', 'G4 C4 C4:.5 C4:.5 C4', 'C4:.5 D4:.5 E4:.5 F4:.5 G4:2', 'G4 D4 D4 F4', 'E4 D4 C4:2',
        ] },
        // Skip to My Lou (geleneksel, 1840'lar)
        '3-4': { ad: 'Hadi Dansa', vurus: 4, bpm: 120, olcu: [
            'E4 E4 C4 C4', 'E4:.5 E4:.5 E4 G4:2', 'D4 D4 B3 B3', 'D4:.5 D4:.5 D4 F4:2', 'E4 E4 C4 C4', 'E4:.5 E4:.5 E4 G4:2',
            'D4 E4:.5 F4:.5 E4 D4', 'C4:2 C4:2', 'E4 E4 C4 C4', 'E4:.5 E4:.5 E4 G4:2', 'D4 E4:.5 F4:.5 E4 D4', 'C4:2 C4:2',
        ] },
        // Yankee Doodle (geleneksel, 18. yy)
        '4-1': { ad: 'Midilli Marşı', vurus: 4, bpm: 120, olcu: [
            'C4 C4 D4 E4', 'C4 E4 D4:2', 'C4 C4 D4 E4', 'C4:2 B3:2', 'C4 C4 D4 E4', 'F4 E4 D4 C4',
            'B3 G3 A3 B3', 'C4:2 C4:2', 'C4 C4 D4 E4', 'F4 E4 D4 C4', 'B3 G3 A3 B3', 'C4:2 C4:2',
        ] },
        // Go Tell Aunt Rhody (J.-J. Rousseau, 1752; halk ezgisi)
        '4-2': { ad: 'Kazların Yürüyüşü', vurus: 4, bpm: 120, olcu: [
            'E4:2 E4 D4', 'C4:2 C4:2', 'D4:2 D4 D4', 'F4 E4 D4 C4', 'G4:2 G4 F4', 'E4:2 E4:2',
            'D4 C4 D4 E4', 'C4:4', 'G4:2 G4 F4', 'E4:2 E4:2', 'D4 C4 D4 E4', 'C4:4',
        ] },
        // Jingle Bells (J. L. Pierpont, 1857)
        '4-3': { ad: 'Zilleri Çal', vurus: 4, bpm: 126, olcu: [
            'E4 E4 E4:2', 'E4 E4 E4:2', 'E4 G4 C4:1.5 D4:.5', 'E4:4', 'F4 F4 F4:1.5 F4:.5', 'F4 E4 E4 E4:.5 E4:.5',
            'E4 D4 D4 E4', 'D4:2 G4:2', 'F4 F4 F4:1.5 F4:.5', 'F4 E4 E4 E4:.5 E4:.5', 'G4 G4 F4 D4', 'C4:4',
        ] },
        // 9. Senfoni (L. v. Beethoven, 1824)
        '4-4': { ad: 'Neşeye Övgü', vurus: 4, bpm: 126, olcu: [
            'E4 E4 F4 G4', 'G4 F4 E4 D4', 'C4 C4 D4 E4', 'E4:1.5 D4:.5 D4:2', 'D4 D4 E4 C4', 'D4 E4:.5 F4:.5 E4 C4',
            'D4 E4:.5 F4:.5 E4 D4', 'C4 D4 G3:2', 'E4 E4 F4 G4', 'G4 F4 E4 D4', 'C4 C4 D4 E4', 'D4:1.5 C4:.5 C4:2',
        ] },
    };
});
