"""Every sprite the pipeline knows how to make. Add a module's ASSETS list here."""
import importlib

MODULES = ['terrain', 'crops', 'trees', 'buildings', 'animals', 'decor', 'characters']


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
