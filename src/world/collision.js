// Zusammenstöße ohne Physik-Bibliothek: Hindernisse sind Kreise (Baumstämme, große Felsen),
// der Spieler ist ebenfalls ein Kreis. Ein Raster sorgt dafür, dass nur Hindernisse in der Nähe
// geprüft werden. Hütten und andere Kästen kommen später dazu.

const CELL = 4; // Kantenlänge einer Rasterzelle in Metern; größer als jedes Hindernis plus Spieler

export class CollisionWorld {
  constructor() {
    this.cells = new Map();
    this.count = 0;
  }

  /** Fügt Kreise { x, z, r } hinzu. */
  addCircles(circles) {
    for (const circle of circles) {
      const key = cellKey(Math.floor(circle.x / CELL), Math.floor(circle.z / CELL));
      if (!this.cells.has(key)) this.cells.set(key, []);
      this.cells.get(key).push(circle);
      this.count++;
    }
  }

  /** Ruft fn(kreis) für alle Kreise auf, die den Bereich um (x, z) mit dem Radius radius berühren könnten. */
  near(x, z, radius, fn) {
    const x0 = Math.floor((x - radius) / CELL) - 1;
    const x1 = Math.floor((x + radius) / CELL) + 1;
    const z0 = Math.floor((z - radius) / CELL) - 1;
    const z1 = Math.floor((z + radius) / CELL) + 1;
    for (let cz = z0; cz <= z1; cz++) {
      for (let cx = x0; cx <= x1; cx++) {
        const list = this.cells.get(cellKey(cx, cz));
        if (list) for (const circle of list) fn(circle);
      }
    }
  }

  /**
   * Schiebt einen Kreis (Position mit x und z) aus allen Hindernissen heraus. Die Geschwindigkeit
   * verliert den Anteil, der ins Hindernis zeigt – so gleitet man an Stämmen entlang statt hängenzubleiben.
   * Gibt true zurück, wenn etwas berührt wurde.
   */
  resolveCircle(position, radius, velocity = null) {
    let touched = false;
    // Zwei Durchgänge: Steht man zwischen zwei Stämmen, kann der erste Schub in den zweiten führen.
    for (let pass = 0; pass < 2; pass++) {
      this.near(position.x, position.z, radius, (circle) => {
        const dx = position.x - circle.x;
        const dz = position.z - circle.z;
        const min = circle.r + radius;
        const d2 = dx * dx + dz * dz;
        if (d2 >= min * min) return;
        const d = Math.sqrt(d2) || 1e-6;
        const nx = d2 > 0 ? dx / d : 1;
        const nz = d2 > 0 ? dz / d : 0;
        position.x = circle.x + nx * min;
        position.z = circle.z + nz * min;
        if (velocity) {
          const into = velocity.x * nx + velocity.z * nz;
          if (into < 0) {
            velocity.x -= into * nx;
            velocity.z -= into * nz;
          }
        }
        touched = true;
      });
    }
    return touched;
  }
}

// Zellen als Zahl statt Text: schneller und ohne Speichermüll. Reicht für ±32.000 Zellen je Achse.
const cellKey = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);
