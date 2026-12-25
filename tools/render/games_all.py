# Several of the games' render jobs one after another in one Blender, so that they need one place in the queue.
#   run.sh games_all.py <out dir> "games.py <sub folder> <arguments…>" "games_run.py <sub folder> <arguments…>" …
# Every job starts as in a fresh Blender: an empty file, the shared modules loaded anew.
import bpy, sys, os, traceback
HERE = os.path.dirname(os.path.abspath(__file__)); argv = sys.argv[sys.argv.index('--') + 1:]; OUT = argv[0]
for job in argv[1:]:
    script, sub, *rest = job.split(); path = f'{HERE}/{script}'
    for n, m in list(sys.modules.items()):
        if (getattr(m, '__file__', None) or '').startswith(HERE): del sys.modules[n]
    bpy.ops.wm.read_factory_settings(use_empty=True); sys.argv = ['blender', '--', f'{OUT}/{sub}', *rest]; os.makedirs(f'{OUT}/{sub}', exist_ok=True)
    try: exec(compile(open(path).read(), path, 'exec'), {'__name__': '__main__', '__file__': path})
    except Exception: traceback.print_exc(); print('Error in', job)
