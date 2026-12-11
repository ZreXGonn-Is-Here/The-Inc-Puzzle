extends CharacterBody2D

signal player_moved

const SPEED := 300.0
const JUMP_VELOCITY := -520.0
var gravity: float = 1350.0
var move_axis: float = 0.0

func _ready() -> void:
	var shape := CollisionShape2D.new()
	var capsule := CapsuleShape2D.new()
	capsule.radius = 18.0
	capsule.height = 62.0
	shape.shape = capsule
	shape.position.y = -31.0
	add_child(shape)
	queue_redraw()

func _physics_process(delta: float) -> void:
	if not is_on_floor():
		velocity.y += gravity * delta
	else:
		if Input.is_action_just_pressed("lompat"):
			velocity.y = JUMP_VELOCITY

	var keyboard_axis := Input.get_axis("kiri", "kanan")
	var axis := move_axis if not is_zero_approx(move_axis) else keyboard_axis
	velocity.x = axis * SPEED
	move_and_slide()
	queue_redraw()

func set_move_axis(value: float) -> void:
	move_axis = clampf(value, -1.0, 1.0)

func request_jump() -> void:
	if is_on_floor():
		velocity.y = JUMP_VELOCITY

func _draw() -> void:
	# Karakter sederhana bergaya blok sebagai placeholder aset final.
	draw_rect(Rect2(Vector2(-15, -59), Vector2(30, 30)), Color("#f2c078"))
	draw_rect(Rect2(Vector2(-18, -30), Vector2(36, 32)), Color("#4b83b8"))
	draw_rect(Rect2(Vector2(-17, 0), Vector2(13, 24)), Color("#26334a"))
	draw_rect(Rect2(Vector2(4, 0), Vector2(13, 24)), Color("#26334a"))
	draw_circle(Vector2(-5, -45), 2.5, Color("#20202a"))
	draw_circle(Vector2(6, -45), 2.5, Color("#20202a"))
