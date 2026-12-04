"""Turns the company's sample proposal (Proposal Template.docx) into a blank template with
{{placeholders}}. Layout, fonts, numbering and the letterhead stay exactly as in the sample.
A paragraph that reads {{list:name}} is repeated once per line when the proposal is made."""
import sys, copy, docx
src, out = sys.argv[1], sys.argv[2]
d = docx.Document(src)
P = d.paragraphs

def set_runs(p, texts):
    """keep the first len(texts) runs (their formatting), put texts in them, drop the rest and any hyperlinks"""
    runs = p.runs
    for el in list(p._p):
        if el.tag.endswith('}hyperlink'): p._p.remove(el)
    for i, r in enumerate(runs):
        if i < len(texts): r.text = texts[i]
        else: r._r.getparent().remove(r._r)

def drop(p): p._p.getparent().remove(p._p)

assert P[0].text.startswith('BID PROPOSAL') and P[36].text.startswith('Total Cost'), 'unexpected sample layout'
set_runs(P[1], ['EST #: {{est}}'])
set_runs(P[3], ['{{date}}'])
set_runs(P[5], ['Attn:', ' ', '{{attn}}'])
# address lines under Attn: a list paragraph made from the plain date paragraph's look
addr = copy.deepcopy(P[3]._p); P[5]._p.addnext(addr)
for t in addr.iter():
    if t.tag.endswith('}t'): t.text = '{{list:addr}}'
set_runs(P[8], ['RE', ': ', '{{re}}'])
set_runs(P[10], ['{{greeting}}'])
set_runs(P[11], ['{{intro}}'])
set_runs(P[13], ['{{list:scope}}'])
for p in P[14:29]: drop(p)
# the last (bold) clarification gets the same numbering indent as the others
P[34]._p.remove(P[34]._p.pPr); P[34]._p.insert(0, copy.deepcopy(P[31]._p.pPr))
set_runs(P[31], ['{{list:clar}}'])
for p in P[32:34]: drop(p)
set_runs(P[34], ['This quote is subject to and conditioned upon the use of terms which are acceptable to Action Electric Co., Inc. Pricing is good for {{valid}} days unless otherwise noted.'])
set_runs(P[36], ['Total Cost: ', '{{total}}'])
set_runs(P[41], ['{{signName}}'])
set_runs(P[42], ['{{signTitle}}'])
# the e-mail line is a hyperlink in the sample: make it plain text
P[43]._p.append(copy.deepcopy(P[42].runs[0]._r)); 
for el in list(P[43]._p):
    if el.tag.endswith('}hyperlink'): P[43]._p.remove(el)
P[43].runs[-1].text = '{{signEmail}}'
set_runs(P[44], ['Cell: ', '{{signCell}}'])
for rid, rel in list(d.part.rels.items()):
    if rel.reltype.endswith('/hyperlink'): d.part.drop_rel(rid)
cp = d.core_properties; cp.author = 'Action Civil'; cp.last_modified_by = ''; cp.title = 'Bid proposal'
d.save(out)
print('ok')
