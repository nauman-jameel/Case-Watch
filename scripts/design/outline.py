import re,html,sys
def outline(b,n):
  t=open(b+'.html').read()
  i=t.find('<main'); t=t[i if i>=0 else 0:]
  t=re.sub(r'<svg.*?</svg>','',t,flags=re.S)
  t=re.sub(r'<(aside|nav|header|section|table|dialog|form|div)[^>]*class="([^"]*(?:drawer|dialog|modal|panel|tabs|card|sheet)[^"]*)"[^>]*>',lambda m:f'\n[{m.group(1)}.{m.group(2)}] ',t)
  t=re.sub(r'<(tr|li|h1|h2|h3|label|p)[^>]*>','\n',t)
  t=re.sub(r'<[^>]+>',' ',t)
  t=html.unescape(re.sub(r'[ \t]+',' ',t))
  t='\n'.join(l.strip() for l in t.split('\n') if l.strip())
  print('=====',b); print(t[:n])
n=int(sys.argv[1])
for b in sys.argv[2:]: outline(b,n)
