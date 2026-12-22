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
    # more buildings
    'roof_green': '#4E8A4E', 'roof_green_dark': '#3D6E3E', 'roof_blue': '#4F74A6', 'roof_blue_dark': '#3E5D88',
    'roof_brown': '#6E4C34', 'roof_brown_dark': '#55392A', 'roof_purple': '#76528E', 'roof_purple_dark': '#5B3E70',
    'coop_wall': '#E8C878', 'coop_wall_dark': '#CDAC5C', 'cream': '#F1E3C2', 'cream_dark': '#D6C49D',
    'concrete': '#C2BCB0', 'concrete_dark': '#A39D92', 'wall_stone': '#C9BBA2', 'wall_stone_dark': '#A9997F',
    'bread': '#D49A4E', 'bread_light': '#E8B86A', 'milk': '#F4F1EA',
    # more crops
    'tomato': '#D93A2E', 'tomato_light': '#EE5E45', 'pepper': '#CC2F28', 'pepper_light': '#E4513F',
    'eggplant': '#5B2E6B', 'eggplant_light': '#7D4A8E', 'calyx': '#4F8A3A',
    'blueberry': '#4A5FA8', 'blueberry_light': '#7089C8', 'blueberry_dark': '#34447E',
    'raspberry': '#C8284F', 'raspberry_light': '#E04B6E',
    'cotton': '#F8F5EC', 'cotton_shade': '#E3DDCF', 'boll': '#7E5A3A',
    'soy_pod': '#BFA65E', 'soy_pod_green': '#9DB45A', 'soy_leaf': '#C9B44E',
    'artichoke': '#7E9A6A', 'artichoke_light': '#A0B88A', 'artichoke_purple': '#80608C', 'silver_leaf': '#8AAA80',
    'grape': '#6A3A78', 'grape_light': '#8C5A9C', 'grape_green': '#B4C866',
    'pea_pod': '#94CF58', 'pea_pod_light': '#A2D86A',
    'pumpkin': '#E8862A', 'pumpkin_light': '#F6A548', 'pumpkin_dark': '#C46A1C',
    'squash': '#F2C33C', 'squash_light': '#F9DA6A', 'squash_dark': '#D9A02A',
    'sunflower': '#F6C230', 'sunflower_dark': '#E0A21E', 'sunflower_disc': '#5C3A1E',
    'rice': '#D9C06A', 'rice_light': '#ECD88E', 'rice_green': '#9CC45A', 'water': '#7FB3C4', 'water_light': '#A6CFDA',
    # fruit trees
    'orange': '#F2902A', 'orange_light': '#F8AC4A', 'lemon': '#F4D63A', 'lemon_light': '#F9E66C',
    'lime': '#8CC83E', 'lime_light': '#AEDB60', 'plum': '#6C3A80', 'plum_light': '#8E58A0',
    'peach': '#F4A26A', 'peach_light': '#F9C08E', 'peach_blush': '#E5735A',
    'banana': '#F2D046', 'banana_green': '#A9C24E', 'date': '#8A4A22', 'date_light': '#A8602E',
    'palm_leaf': '#4E9A44', 'palm_leaf_light': '#6CB453', 'palm_trunk': '#9A7652', 'palm_trunk_dark': '#7A5A3C',
    'citrus_leaf': '#2F7A35', 'citrus_leaf_light': '#469A44',
    # more animals
    'wool': '#F3EEE2', 'wool_shade': '#DCD4C3', 'sheep_face': '#3A302A',
    'pig': '#F2B2AA', 'pig_dark': '#DE928B', 'pig_light': '#F8CBC4',
    'goat': '#EEE7D8', 'goat_shade': '#D6CCB8', 'horse': '#8F5A34', 'horse_dark': '#6A4026', 'mane': '#3D2A1E',
    'duck': '#F6F2E8', 'duck_shade': '#E2DACB', 'duck_bill': '#F0A33A',
    'bull': '#6A4130', 'bull_dark': '#4A2C20', 'bull_face': '#7A4C38', 'goose_grey': '#B9B7B0', 'goose_dark': '#8F8C86',
    'brass': '#D8A84A', 'brass_dark': '#A87C2E', 'hive_white': '#F2EEE2', 'hive_shade': '#D8D2C0', 'bee': '#F2C230', 'tank_blue': '#5C88B0', 'tank_blue_dark': '#46698C',
    # machines and extras
    'tractor_red': '#C8443A', 'tractor_red_dark': '#9C332C', 'tractor_green': '#4F8C45', 'tractor_green_dark': '#3B6E35',
    'machine_yellow': '#E9B53A', 'machine_yellow_dark': '#C2902A', 'tyre': '#35322F', 'tyre_light': '#4A4642',
    'canvas': '#EDE2C8', 'canvas_stripe': '#D9534A', 'silo_metal': '#B9C0C4', 'silo_metal_dark': '#949BA0',
    'awning_red': '#D65145', 'awning_white': '#F5EFE2', 'gold': '#F2C14A', 'gold_dark': '#C99A2E',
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
