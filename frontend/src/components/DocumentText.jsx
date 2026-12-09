import {Fragment} from 'react';
import {readDocument,safeDocumentHref} from './contentDocument';
function renderNode(node,key,id){
  if(node.type==='text'){
    let value=node.text;
    for(const [i,mark] of (node.marks||[]).entries()){
      if(mark.type==='bold')value=<strong key={i}>{value}</strong>;
      if(mark.type==='italic')value=<em key={i}>{value}</em>;
      if(mark.type==='underline')value=<u key={i}>{value}</u>;
      const href=mark.type==='link'?safeDocumentHref(mark.attrs?.href):null;
      if(href)value=<a key={i} href={href} {...(/^https?:/i.test(href)?{target:'_blank',rel:'noopener noreferrer'}:{})}>{value}</a>;
    }
    return <Fragment key={key}>{value}</Fragment>;
  }
  const content=(node.content||[]).map((child,index)=>renderNode(child,index));
  if(node.type==='hardBreak')return <br key={key}/>;
  if(node.type==='table')return <div className="legal-document-table" key={key} tabIndex={0} role="region" aria-label="Táblázat"><table><tbody>{content}</tbody></table></div>;
  const Tag={paragraph:'p',heading:node.attrs?.level===3?'h3':'h2',bulletList:'ul',orderedList:'ol',listItem:'li',tableRow:'tr',tableCell:'td',tableHeader:'th'}[node.type];
  if(!Tag)return null;
  const props={};
  if(id){props.id=id;props.tabIndex=-1;}
  if(node.type==='orderedList')props.start=node.attrs?.start||1;
  if(node.type==='tableHeader')props.scope='col';
  if(['tableCell','tableHeader'].includes(node.type)){props.colSpan=node.attrs?.colspan;props.rowSpan=node.attrs?.rowspan;}
  return <Tag key={key} {...props}>{content}</Tag>;
}
export default function DocumentText({ text = '', withContents = false }) {
  const blocks = readDocument(text).content;
  const headings = new Map();
  if (withContents) {
    blocks.forEach((node, index) => {
      if (node.type !== 'heading' || node.attrs?.level === 3) return;
      const label = (node.content || []).map(part => part.text ?? ' ').join('').replace(/\s+/g, ' ').trim();
      if (label) headings.set(index, { id: 'szakasz-' + (headings.size + 1), label });
    });
  }
  const article = (
    <article className="legal-document">
      {blocks.map((node, index) => renderNode(node, index, headings.get(index)?.id))}
    </article>
  );
  if (!headings.size) return article;
  const anchors = (
    <ul className="legal-contents__links">
      {Array.from(headings.values(), ({ id, label }) => (
        <li key={id}><a href={'#' + id}>{label}</a></li>
      ))}
    </ul>
  );
  return (
    <div className="legal-layout">
      <nav className="legal-contents legal-contents--desktop" aria-label="Az oldal tartalma">
        <p className="legal-contents__title">Tartalom</p>
        {anchors}
      </nav>
      <details className="legal-contents legal-contents--mobile">
        <summary className="legal-contents__title">Tartalom</summary>
        {anchors}
      </details>
      {article}
    </div>
  );
}
