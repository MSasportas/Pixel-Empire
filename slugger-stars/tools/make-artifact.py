# Makes artifact.html: the page without <html>/<head>/<body> tags, for publishing as a claude.ai Artifact.
import re, sys, pathlib
src = pathlib.Path(__file__).resolve().parent.parent / 'index.html'
out = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else src.parent / 'artifact.html'
s = src.read_text()
head = s.split('<!--ARTIFACT-START-->')[1].split('<!--HEAD-END-->')[0]
body = s.split('<body>')[1].split('</body>')[0]
out.write_text(head.strip() + '\n' + body.strip() + '\n')
print('wrote', out)
