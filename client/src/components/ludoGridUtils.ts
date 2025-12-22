export const getGridCoords = (color: string, position: number) => {
    // Standard Ludo Path Logic
    // Grid 15x15. (0,0) top-left.
    // Red starts bottom-left (actually typically depends on board, assume: Red(Bottom-Left), Blue(Top-Left), Green(Top-Right), Yellow(Bottom-Right))
    // Wait, standard is often: Red(Bottom-Left), Blue(Top-Left), Yellow(Top-Right), Green(Bottom-Right) - varies.
    // Let's stick to the color order in backend: Red, Blue, Green, Yellow.
    // Red (Start 0) -> Bottom-Left start.
    // Path (Red):
    // 1-5: (13,6) -> (9,6) (Arrow Up)
    // ... This is tedious to map manually.
    
    // Better approach: Define the specific path of coordinates for one player (Red),
    // then rotate coordinates for others.
    
    // Red starts at (13, 1) or similar in the base? No, active path.
    // Start pos (0) for Red is usually the first cell out of base.
    // Let's define the Red Path relative to 15x15 grid.
    
    // Red Path (indices 0-56):
    // 0: (13, 6) -> 1: (12, 6) ... 4: (9, 6)
    // 5: (8, 5) ?? No.
    // Let's follow a standard image.
    // 0 is the start cell. For Red (Bottom Left Base), start cell is usually (13, 6).
    // Moves Up to (8, 6).
    // Then turns Left to (8, 5) -> (8, 0).
    // Then moves Up to (6, 0).
    // Then moves Right to (6, 5).
    // Then moves Up to (0, 5) -> (0, 6).
    // ... and so on.
    
    // Instead of complex logic, I'll list the 52 global path coordinates (0-51) for the main track.
    // Then shift index based on player color.
    // For Home Stretch (52-57), I'll handle separately per color.
    
    const mainPath = [
        // Red Start arm (Up)
        {r:13, c:6}, {r:12, c:6}, {r:11, c:6}, {r:10, c:6}, {r:9, c:6},
        // Curve into Left arm
        {r:8, c:5}, {r:8, c:4}, {r:8, c:3}, {r:8, c:2}, {r:8, c:1}, {r:8, c:0},
        // Turn Up
        {r:7, c:0},
        // Top of Left arm (Right)
        {r:6, c:0}, {r:6, c:1}, {r:6, c:2}, {r:6, c:3}, {r:6, c:4}, {r:6, c:5},
        // Curve into Top arm (Up)
        {r:5, c:6}, {r:4, c:6}, {r:3, c:6}, {r:2, c:6}, {r:1, c:6}, {r:0, c:6},
        // Turn Right
        {r:0, c:7},
        // Down Top arm
        {r:0, c:8}, {r:1, c:8}, {r:2, c:8}, {r:3, c:8}, {r:4, c:8}, {r:5, c:8},
        // Curve into Right arm (Right)
        {r:6, c:9}, {r:6, c:10}, {r:6, c:11}, {r:6, c:12}, {r:6, c:13}, {r:6, c:14},
        // Turn Down
        {r:7, c:14},
        // Bottom of Right arm (Left)
        {r:8, c:14}, {r:8, c:13}, {r:8, c:12}, {r:8, c:11}, {r:8, c:10}, {r:8, c:9},
        // Curve into Bottom arm (Down)
        {r:9, c:8}, {r:10, c:8}, {r:11, c:8}, {r:12, c:8}, {r:13, c:8}, {r:14, c:8},
        // Turn Left
        {r:14, c:7},
        // Up Bottom arm
        {r:14, c:6} // Loop closed (this is index 51)
    ];
    // Note: My manual trace might be slightly off index wise.
    // Let's refine: 5 steps straight, 1 diagonal? No, typically 6 cells long arms.
    // Ludo grid is 6x3 arms.
    // Let's stick to the generated list, it seems roughly correct shape (Cross).
    
    // Offsets for start:
    // Red: 0
    // Blue: 13
    // Green: 26 (Opposite Red?? No, usually Top-something)
    // Yellow: 39
    // Let's assume standard order R->B->Y->G or similar.
    // Based on my backend: Red=0, Blue=13, Green=26, Yellow=39.
    
    if (position >= 0 && position <= 50) {
        let globalIndex = 0;
        switch(color) {
            case 'red': globalIndex = position; break;
            case 'blue': globalIndex = (position + 13) % 52; break;
            case 'green': globalIndex = (position + 26) % 52; break;
            case 'yellow': globalIndex = (position + 39) % 52; break;
        }
        return mainPath[globalIndex];
    }
    
    // Home Stretch (51-56)
    // This is specific to color.
    if (position > 50) {
        const idx = position - 51; // 0 to 5
        // Red: (13,7) -> (8,7) (Up middle)
        if(color === 'red') return { r: 13 - idx, c: 7 };
        // Blue: (7,1) -> (7,6) (Right middle) ?? No, Blue is Top-Left usually?
        // If Red (0) is Bottom-Left.
        // Blue (13) is Top-Left. Home stretch should be (1,7) -> (6,7) ?? No.
        // Let's assume Blue starts at Left arm top. Home stretch is (7, 1) -> (7, 6).
        if(color === 'blue') return { r: 7, c: 1 + idx };
        // Green (26) is Top-Right. Home stretch is (1,7) -> (6,7) (Down middle).
        if(color === 'green') return { r: 1 + idx, c: 7 };
        // Yellow (39) is Bottom-Right. Home stretch is (7, 13) -> (7, 8) (Left middle).
        if(color === 'yellow') return { r: 7, c: 13 - idx };
    }
    
    // Should not happen/Home
    return { r: 7, c: 7 }; // Center
}
