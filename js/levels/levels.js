/**
 * Factory for creating a reusable level definition.
 * Replace the placeholder update/render logic with your game mechanics.
 */
function createLevel(config) {
  let time = 0;
  let orbX = 120;
  let orbY = 250;
  let direction = 1;

  return {
    id: config.id,
    name: config.name,
    background: config.background,
    accent: config.accent,
    speed: config.speed,

    init(game) {
      time = 0;
      orbX = 100;
      orbY = game.height / 2;
      direction = 1;
    },

    update(dt, game) {
      time += dt;
      orbX += direction * config.speed * dt;
      if (orbX > game.width - 60) {
        orbX = game.width - 60;
        direction = -1;
      } else if (orbX < 60) {
        orbX = 60;
        direction = 1;
      }
      orbY = game.height / 2 + Math.sin(time * 2.5) * 85;
    },

    render(ctx, game) {
      ctx.fillStyle = config.background;
      ctx.fillRect(0, 0, game.width, game.height);

      // Subtle reference grid
      ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
      ctx.lineWidth = 1;
      for (let x = 50; x < game.width; x += 50) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, game.height);
        ctx.stroke();
      }
      for (let y = 50; y < game.height; y += 50) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(game.width, y);
        ctx.stroke();
      }

      // Placeholder moving orb to verify the loop runs smoothly
      ctx.beginPath();
      ctx.arc(orbX, orbY, 22, 0, Math.PI * 2);
      ctx.fillStyle = config.accent;
      ctx.fill();

      // Level title overlay
      ctx.fillStyle = "#f8fafc";
      ctx.font = "700 28px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`Level ${config.id}: ${config.name}`, game.width / 2, 64);

      ctx.fillStyle = "rgba(248, 250, 252, 0.72)";
      ctx.font = "400 14px system-ui, sans-serif";
      ctx.fillText(
        `Canvas ${game.width}x${game.height} · Speed ${config.speed} px/s`,
        game.width / 2,
        92
      );
    },

    destroy() {},
  };
}

export const LEVELS = [
  createLevel({
    id: 1,
    name: "Meadow",
    background: "#0f2922",
    accent: "#34d399",
    speed: 140,
  }),
  createLevel({
    id: 2,
    name: "Harbor",
    background: "#0f1f38",
    accent: "#38bdf8",
    speed: 190,
  }),
  createLevel({
    id: 3,
    name: "Canyon",
    background: "#2e1a12",
    accent: "#fb923c",
    speed: 240,
  }),
  createLevel({
    id: 4,
    name: "Nebula",
    background: "#1e1233",
    accent: "#c084fc",
    speed: 290,
  }),
  createLevel({
    id: 5,
    name: "Summit",
    background: "#2c1118",
    accent: "#fb7185",
    speed: 350,
  }),
];
