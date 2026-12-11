extends Node2D

const PlayerScript = preload("res://scripts/player.gd")

const ROOM_COUNT := 50
const ROOM_WIDTH := 1280.0
const FLOOR_Y := 650.0

var room_order: Array[int] = []
var room_position := 0
var difficulty := "Normal"
var time_limit := 900.0
var time_left := 900.0
var switches := [false, false]
var switch_positions := [Vector2(360, 620), Vector2(850, 620)]
var player: CharacterBody2D
var hud_label: Label
var status_label: Label
var timer_label: Label
var menu_layer: CanvasLayer
var game_layer: CanvasLayer
var game_started := false
var game_over := false

func _ready() -> void:
	_setup_input()
	show_menu()

func _setup_input() -> void:
	_add_key_action("kiri", [KEY_A, KEY_LEFT])
	_add_key_action("kanan", [KEY_D, KEY_RIGHT])
	_add_key_action("lompat", [KEY_SPACE, KEY_W, KEY_UP])
	_add_key_action("interaksi", [KEY_E, KEY_ENTER])

func _add_key_action(action_name: String, keys: Array) -> void:
	if not InputMap.has_action(action_name):
		InputMap.add_action(action_name)
	for key in keys:
		var event := InputEventKey.new()
		event.physical_keycode = key
		InputMap.action_add_event(action_name, event)

func _clear_layers() -> void:
	if menu_layer:
		menu_layer.queue_free()
		menu_layer = null
	if game_layer:
		game_layer.queue_free()
		game_layer = null
	for child in get_children():
		if child is CharacterBody2D or child is StaticBody2D:
			child.queue_free()

func _make_label(parent: Control, text_value: String, size: int, color: Color = Color.WHITE) -> Label:
	var label := Label.new()
	label.text = text_value
	label.add_theme_font_size_override("font_size", size)
	label.add_theme_color_override("font_color", color)
	parent.add_child(label)
	return label

func _make_button(parent: Control, text_value: String, callback: Callable) -> Button:
	var button := Button.new()
	button.text = text_value
	button.custom_minimum_size = Vector2(260, 54)
	button.add_theme_font_size_override("font_size", 20)
	button.pressed.connect(callback)
	parent.add_child(button)
	return button

func show_menu() -> void:
	_clear_layers()
	game_started = false
	game_over = false
	queue_redraw()

	menu_layer = CanvasLayer.new()
	add_child(menu_layer)
	var backdrop := ColorRect.new()
	backdrop.color = Color("#111827")
	backdrop.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	menu_layer.add_child(backdrop)

	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	menu_layer.add_child(center)
	var panel := VBoxContainer.new()
	panel.custom_minimum_size = Vector2(340, 0)
	panel.add_theme_constant_override("separation", 16)
	center.add_child(panel)

	var title := _make_label(panel, "MAZE 50", 52, Color("#f5c96b"))
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	var subtitle := _make_label(panel, "Petualangan Teka-Teki Kerja Sama", 17, Color("#d4dbe8"))
	subtitle.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	var hint := _make_label(panel, "Pilih tingkat kesulitan", 19)
	hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER

	for level in ["Mudah", "Normal", "Sulit", "Insane", "Hell"]:
		_make_button(panel, level, func(): start_game(level))

	var info := _make_label(panel, "50 ruangan • Urutan acak • Maks. 8 pemain", 14, Color("#aab5c8"))
	info.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER

func start_game(level: String) -> void:
	_clear_layers()
	difficulty = level
	match level:
		"Mudah": time_limit = 1200.0
		"Normal": time_limit = 900.0
		"Sulit": time_limit = 600.0
		"Insane": time_limit = 300.0
		"Hell": time_limit = 60.0
	time_left = time_limit
	room_order.clear()
	for room in range(1, ROOM_COUNT + 1):
		room_order.append(room)
	room_order.shuffle()
	room_position = 0
	game_started = true
	game_over = false
	_build_hud()
	load_room()

func _build_hud() -> void:
	game_layer = CanvasLayer.new()
	add_child(game_layer)
	var top := PanelContainer.new()
	top.set_anchors_and_offsets_preset(Control.PRESET_TOP_WIDE)
	top.offset_bottom = 76
	top.add_theme_stylebox_override("panel", _panel_style(Color("#172235")))
	game_layer.add_child(top)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 24)
	top.add_child(row)
	hud_label = _make_label(row, "Ruangan 1/50", 21, Color("#f5c96b"))
	timer_label = _make_label(row, "Waktu: 15:00", 20)
	status_label = _make_label(row, "Aktifkan kedua sakelar", 17, Color("#b9c8dc"))

	var controls := HBoxContainer.new()
	controls.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_WIDE)
	controls.offset_top = -86
	controls.alignment = BoxContainer.ALIGNMENT_CENTER
	controls.add_theme_constant_override("separation", 14)
	game_layer.add_child(controls)
	var left := _make_button(controls, "◀", func(): _set_player_axis(0.0))
	left.custom_minimum_size = Vector2(76, 54)
	left.button_down.connect(func(): _set_player_axis(-1.0))
	left.button_up.connect(func(): _set_player_axis(0.0))
	var right := _make_button(controls, "▶", func(): _set_player_axis(0.0))
	right.custom_minimum_size = Vector2(76, 54)
	right.button_down.connect(func(): _set_player_axis(1.0))
	right.button_up.connect(func(): _set_player_axis(0.0))
	var jump_button := _make_button(controls, "LOMPAT", func(): _jump_player())
	jump_button.custom_minimum_size = Vector2(110, 54)
	var action_button := _make_button(controls, "AKSI (E)", func(): _interact())
	action_button.custom_minimum_size = Vector2(110, 54)

func _panel_style(color: Color) -> StyleBoxFlat:
	var style := StyleBoxFlat.new()
	style.bg_color = color
	style.set_content_margin_all(12)
	style.corner_radius_top_left = 10
	style.corner_radius_top_right = 10
	style.corner_radius_bottom_left = 10
	style.corner_radius_bottom_right = 10
	return style

func _set_player_axis(value: float) -> void:
	if is_instance_valid(player):
		player.set_move_axis(value)

func _jump_player() -> void:
	if is_instance_valid(player):
		player.request_jump()

func load_room() -> void:
	switches = [false, false]
	if is_instance_valid(player):
		player.queue_free()
	_make_floor(Vector2(ROOM_WIDTH / 2.0, FLOOR_Y + 20), Vector2(ROOM_WIDTH, 40))
	_make_floor(Vector2(590, 520), Vector2(190, 24))
	_make_floor(Vector2(970, 445), Vector2(150, 24))
	player = CharacterBody2D.new()
	player.set_script(PlayerScript)
	player.position = Vector2(100, 580)
	add_child(player)
	var number := room_order[room_position]
	hud_label.text = "Ruangan %d/50  •  Peta #%d" % [room_position + 1, number]
	status_label.text = "Tekan E di dekat kedua sakelar"
	queue_redraw()

func _make_floor(at: Vector2, size: Vector2) -> void:
	var body := StaticBody2D.new()
	body.position = at
	var collision := CollisionShape2D.new()
	var rectangle := RectangleShape2D.new()
	rectangle.size = size
	collision.shape = rectangle
	body.add_child(collision)
	add_child(body)

func _process(delta: float) -> void:
	if not game_started or game_over:
		return
	time_left -= delta
	timer_label.text = "Waktu: %s" % _format_time(maxf(time_left, 0.0))
	if time_left <= 0.0:
		_finish_game(false)
		return
	if Input.is_action_just_pressed("interaksi"):
		_interact()
	if is_instance_valid(player) and player.position.y > 850:
		player.position = Vector2(100, 580)
		player.velocity = Vector2.ZERO

func _format_time(seconds: float) -> String:
	var whole := int(ceil(seconds))
	return "%02d:%02d" % [whole / 60, whole % 60]

func _interact() -> void:
	if not game_started or game_over or not is_instance_valid(player):
		return
	for index in range(switch_positions.size()):
		if player.global_position.distance_to(switch_positions[index]) < 95.0:
			switches[index] = true
			status_label.text = "Sakelar %d aktif!" % (index + 1)
			queue_redraw()
			if switches[0] and switches[1]:
				status_label.text = "Pintu terbuka! Pergi ke pintu."
			return
	if switches[0] and switches[1] and player.position.x > 1100:
		_next_room()

func _next_room() -> void:
	room_position += 1
	if room_position >= ROOM_COUNT:
		_finish_game(true)
		return
	time_left = time_limit
	load_room()

func _finish_game(won: bool) -> void:
	game_over = true
	status_label.text = "Kamu menyelesaikan MAZE 50!" if won else "Waktu habis. Coba lagi!"
	var overlay := ColorRect.new()
	overlay.color = Color("#dd101827")
	overlay.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	game_layer.add_child(overlay)
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	game_layer.add_child(center)
	var panel := VBoxContainer.new()
	center.add_child(panel)
	var message := _make_label(panel, "SELAMAT!" if won else "WAKTU HABIS", 42, Color("#f5c96b"))
	message.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_make_button(panel, "KEMBALI KE MENU", show_menu)

func _unhandled_input(event: InputEvent) -> void:
	if game_started and not game_over and event.is_action_pressed("interaksi"):
		_interact()

func _draw() -> void:
	if not game_started:
		return
	draw_rect(Rect2(Vector2.ZERO, Vector2(ROOM_WIDTH, 720)), Color("#172235"))
	draw_rect(Rect2(Vector2(0, 0), Vector2(ROOM_WIDTH, 560)), Color("#1d2b40"))
	for x in range(0, 1280, 80):
		draw_line(Vector2(x, 0), Vector2(x, 560), Color("#263850"), 1.0)
	draw_rect(Rect2(Vector2(0, FLOOR_Y), Vector2(ROOM_WIDTH, 70)), Color("#526b59"))
	draw_rect(Rect2(Vector2(0, FLOOR_Y), Vector2(ROOM_WIDTH, 8)), Color("#8eae77"))
	draw_rect(Rect2(Vector2(495, 508), Vector2(190, 24)), Color("#8a765b"))
	draw_rect(Rect2(Vector2(895, 433), Vector2(150, 24)), Color("#8a765b"))
	for index in range(2):
		var p: Vector2 = switch_positions[index]
		draw_rect(Rect2(p - Vector2(25, 32), Vector2(50, 32)), Color("#45b982") if switches[index] else Color("#b66a55"))
		draw_circle(p + Vector2(0, -39), 10, Color("#f5c96b") if switches[index] else Color("#788397"))
	draw_rect(Rect2(Vector2(1140, 540), Vector2(65, 110)), Color("#e4bd65") if switches[0] and switches[1] else Color("#596477"))
	draw_string(ThemeDB.fallback_font, Vector2(1124, 525), "KELUAR", HORIZONTAL_ALIGNMENT_LEFT, -1, 15, Color.WHITE)
