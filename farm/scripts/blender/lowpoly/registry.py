"""Every sprite the pipeline knows how to make. Add a module's ASSETS list here."""
import importlib

MODULES = ['terrain', 'crops', 'crops2', 'trees', 'buildings', 'animals', 'animals2', 'buildings2', 'decor', 'decor2', 'icons', 'characters', 'raids', 'raids2']


def all_assets():
    out = []
    for name in MODULES:
        try:
            mod = importlib.import_module(f'lowpoly.{name}')
        except ModuleNotFoundError as e:
            if e.name == f'lowpoly.{name}':
                continue
            raise
        out.extend(mod.ASSETS)
    return out
