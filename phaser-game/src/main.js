import Phaser from 'phaser';

const bootStatus = document.getElementById('boot-status');
function setBootStatus(message, failed = false) {
  if (!bootStatus) return;
  bootStatus.textContent = message;
  bootStatus.style.color = failed ? '#ffd0d0' : '#d9fff0';
  bootStatus.style.borderColor = failed ? '#d66' : '#668078';
  bootStatus.style.background = failed ? '#351919' : '#14231f';
}

window.addEventListener('error', (event) => {
  setBootStatus('ERROR JAVASCRIPT: ' + (event.message || 'Kesalahan tidak diketahui'), true);
});
window.addEventListener('unhandledrejection', (event) => {
  const reason = event.reason;
  setBootStatus('ERROR PROMISE: ' + (reason?.message || String(reason)), true);
});

setBootStatus('PHASER TERIMPORT — sedang membuat game...');

const WORLD = { width: 1600, height: 1000 };
const COLORS = {
  floor: 0x263b35,
  wall: 0x71818a,
  player: 0x83d8bd,
  stone: 0x999b93,
  text: '#ffffff'
};

class MazeScene extends Phaser.Scene {
  constructor() {
    super('MazeScene');
    this.moveDirection = { x: 0, y: 0 };
  }

  create() {
    setBootStatus('PHASER AKTIF — scene berhasil dibuat.');
    this.physics.world.setBounds(0, 0, WORLD.width, WORLD.height);
    this.add.rectangle(WORLD.width / 2, WORLD.height / 2, WORLD.width, WORLD.height, COLORS.floor);

    this.walls = this.physics.add.staticGroup();
    this.addWall(800, 20, 1600, 40);
    this.addWall(800, 980, 1600, 40);
    this.addWall(20, 500, 40, 1000);
    this.addWall(1580, 500, 40, 1000);
    this.addWall(430, 250, 36, 360);
    this.addWall(430, 770, 36, 300);
    this.addWall(760, 180, 36, 260);
    this.addWall(760, 600, 36, 420);
    this.addWall(1100, 380, 36, 520);
    this.addWall(1100, 850, 36, 180);

    this.player = this.add.rectangle(140, 140, 28, 42, COLORS.player);
    this.physics.add.existing(this.player);
    this.player.body.setCollideWorldBounds(true);
    this.player.body.setSize(24, 36);
    this.player.body.setMaxVelocity(210, 210);
    this.player.body.setDrag(900, 900);

    this.stones = this.physics.add.group();
    this.createStone(300, 300);
    this.createStone(900, 700);

    this.physics.add.collider(this.player, this.walls);
    this.physics.add.collider(this.stones, this.walls);
    this.physics.add.collider(this.player, this.stones, this.pushStone, undefined, this);
    this.physics.add.collider(this.stones, this.stones);

    this.cursors = this.input.keyboard.createCursorKeys();
    this.wasd = this.input.keyboard.addKeys('W,A,S,D');

    this.add.text(20, 18, 'MAZE 50  •  PHASER TEST', {
      fontFamily: 'Arial', fontSize: '20px', color: COLORS.text,
      backgroundColor: '#00000088', padding: { x: 10, y: 7 }
    }).setScrollFactor(0).setDepth(100);

    this.add.text(20, 58, 'Gerak: WASD / tombol panah  •  Dorong batu dengan menyentuhnya', {
      fontFamily: 'Arial', fontSize: '13px', color: '#dce8e3'
    }).setScrollFactor(0).setDepth(100);

    this.cameras.main.setBounds(0, 0, WORLD.width, WORLD.height);
    this.cameras.main.startFollow(this.player, true, 0.08, 0.08);
    this.createTouchControls();
  }

  addWall(x, y, width, height) {
    const wall = this.add.rectangle(x, y, width, height, COLORS.wall);
    this.walls.add(wall);
    wall.refreshBody();
    return wall;
  }

  createStone(x, y) {
    const stone = this.add.circle(x, y, 22, COLORS.stone);
    this.physics.add.existing(stone);
    stone.body.setCircle(22);
    stone.body.setBounce(0);
    stone.body.setDrag(500, 500);
    stone.body.setMaxVelocity(260, 260);
    this.stones.add(stone);
    return stone;
  }

  pushStone(player, stone) {
    const velocity = player.body.velocity;
    if (Math.abs(velocity.x) + Math.abs(velocity.y) < 5) return;
    const pushX = Math.abs(velocity.x) >= Math.abs(velocity.y) ? velocity.x : 0;
    const pushY = Math.abs(velocity.y) > Math.abs(velocity.x) ? velocity.y : 0;
    stone.body.setVelocity(pushX * 1.15, pushY * 1.15);
  }

  createTouchControls() {
    const makeButton = (x, y, label, dx, dy) => {
      const button = this.add.rectangle(x, y, 54, 54, 0xffffff, 0.2)
        .setScrollFactor(0).setDepth(110).setStrokeStyle(2, 0xffffff, 0.55)
        .setInteractive();
      this.add.text(x, y, label, {
        fontFamily: 'Arial', fontSize: '24px', color: '#ffffff'
      }).setOrigin(0.5).setScrollFactor(0).setDepth(111);
      const start = () => { this.moveDirection.x = dx; this.moveDirection.y = dy; };
      const stop = () => {
        if (this.moveDirection.x === dx && this.moveDirection.y === dy) {
          this.moveDirection.x = 0;
          this.moveDirection.y = 0;
        }
      };
      button.on('pointerdown', start);
      button.on('pointerup', stop);
      button.on('pointerout', stop);
    };

    const x = 92;
    const y = this.scale.height - 104;
    makeButton(x, y - 58, '▲', 0, -1);
    makeButton(x, y + 58, '▼', 0, 1);
    makeButton(x - 58, y, '◀', -1, 0);
    makeButton(x + 58, y, '▶', 1, 0);
  }

  update() {
    const left = this.cursors.left.isDown || this.wasd.A.isDown || this.moveDirection.x < 0;
    const right = this.cursors.right.isDown || this.wasd.D.isDown || this.moveDirection.x > 0;
    const up = this.cursors.up.isDown || this.wasd.W.isDown || this.moveDirection.y < 0;
    const down = this.cursors.down.isDown || this.wasd.S.isDown || this.moveDirection.y > 0;
    let x = (right ? 1 : 0) - (left ? 1 : 0);
    let y = (down ? 1 : 0) - (up ? 1 : 0);
    const length = Math.hypot(x, y) || 1;
    x /= length;
    y /= length;
    this.player.body.setVelocity(x * 190, y * 190);
  }
}

try {
  new Phaser.Game({
    type: Phaser.CANVAS,
    parent: 'game',
    backgroundColor: '#101820',
    physics: {
      default: 'arcade',
      arcade: { debug: false }
    },
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: 960,
      height: 540
    },
    scene: [MazeScene]
  });
} catch (error) {
  setBootStatus('GAGAL MEMBUAT GAME: ' + (error?.stack || error?.message || String(error)), true);
}
