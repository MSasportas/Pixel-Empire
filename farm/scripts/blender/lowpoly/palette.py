"""Shared colour palette (sRGB hex). Every asset takes its colours from here so the
whole farm reads as one family. See farm/ART_DIRECTION.md section 4."""

PALETTE = {
    # ground
    'grass': '#58963A', 'grass_light': '#70A948', 'grass_dark': '#457F31', 'grass_tuft': '#4F8935',
    'clover': '#7BB851', 'moss': '#4C8434',
    'soil': '#7C4F31', 'soil_light': '#93603B', 'soil_dark': '#5E3B25', 'soil_wet': '#4E3020',
    'soil_dry': '#9A7A58', 'soil_dry_dark': '#7F6347', 'soil_dead': '#837260',
    'dirt': '#A57E55', 'dirt_light': '#B78F62', 'dirt_dark': '#8A6843',
    'stone': '#9C978D', 'stone_light': '#ADA79A', 'stone_dark': '#77736B', 'stone_warm': '#A69580',
    # plants
    'leaf': '#4C9A3C', 'leaf_light': '#6DB64A', 'leaf_dark': '#357A2F', 'leaf_young': '#8CC85A',
    'leaf_dead': '#9C8152', 'leaf_dead_dark': '#7A6440', 'stalk_dead': '#B39A6C',
    'wheat': '#E7B746', 'wheat_light': '#F3D27A', 'wheat_dark': '#C9952F', 'wheat_green': '#A9C25A',
    'straw': '#E2BC62', 'straw_light': '#F0D28A', 'straw_dark': '#C49A45',
    'berry': '#D8343A', 'berry_light': '#EB5A55', 'berry_dark': '#A9232D', 'berry_unripe': '#E8E3B0',
    'seed_dot': '#F3D36B',
    'carrot': '#EE8A2C', 'carrot_light': '#F7A64A', 'carrot_dark': '#C96A1E',
    'carrot_top': '#5DA93F', 'carrot_top_light': '#7CC152',
    'apple': '#D63B2E', 'apple_light': '#EC5E45', 'apple_dark': '#A92A22',
    'cherry': '#B8213A', 'cherry_light': '#D63A50',
    'blossom': '#F4A9C2', 'blossom_light': '#FBD0DE', 'blossom_dark': '#E0809F',
    'bark': '#7B5236', 'bark_light': '#956645', 'bark_dark': '#5C3D29',
    'petal_white': '#F7F2E6', 'petal_yellow': '#F6CB45', 'petal_pink': '#EF8BA6',
    'petal_lavender': '#A890DA', 'petal_orange': '#F29A4A', 'petal_center': '#F2B53C',
    # wood and buildings
    'wood': '#B07842', 'wood_light': '#C99159', 'wood_dark': '#835530', 'wood_grey': '#9C8A73',
    'paint_white': '#F1EADA', 'paint_white_dark': '#D9CFBB',
    'barn_red': '#B2443A', 'barn_red_dark': '#8E3430', 'barn_red_light': '#C65A4B',
    'roof_slate': '#4F5F66', 'roof_slate_dark': '#3E4C53', 'roof_slate_light': '#61737A',
    'roof_terracotta': '#C0613F', 'roof_terracotta_dark': '#9C4A31', 'roof_terracotta_light': '#D27652',
    'house_wall': '#F2E2BC', 'house_wall_dark': '#DCC79E', 'house_trim': '#FBF6EA',
    'door_blue': '#4E7FA0', 'door_green': '#5F8F5A', 'shutter': '#6D9A6A',
    'window': '#8DB8C9', 'window_dark': '#5D8798', 'window_glow': '#F7E3A3',
    'brick': '#A9573E', 'metal': '#7D8186', 'metal_dark': '#5B5F64', 'rope': '#C9A86A',
    # animals and people
    'cow_white': '#F5F0E6', 'cow_patch': '#6B4A35', 'cow_pink': '#EDA9A0', 'horn': '#EDE1C4',
    'hoof': '#4A3A30', 'eye': '#26201C',
    'hen_white': '#F7F2E7', 'hen_shade': '#E4DACA', 'hen_brown': '#C27A3E', 'comb': '#D8343A', 'beak': '#F0A73A',
    'skin': '#F0C39C', 'denim': '#4A74A8', 'shirt': '#D9533F', 'hat_straw': '#E8C46A', 'boot': '#6B4429',
    'hair': '#8F5730',
}


def srgb_to_linear(c: float) -> float:
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def rgb(name_or_hex: str):
    """Linear RGB tuple for a palette name or a #hex colour."""
    h = PALETTE.get(name_or_hex, name_or_hex).lstrip('#')
    return tuple(srgb_to_linear(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4))


def mix(a, b, t: float):
    a, b = rgb(a) if isinstance(a, str) else a, rgb(b) if isinstance(b, str) else b
    return tuple(x + (y - x) * t for x, y in zip(a, b))
