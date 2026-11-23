import { useMemo, useState } from 'react';
import { FieldValue, SheetTemplate, normTemplate, withComputed } from '@td/core';
import { BentoCanvas } from './Bento';
import { CustomSheet, SheetScope } from './CustomSheet';
import { WikiDialog } from './WikiDialog';

export function SheetView({ template, values, onChange, readOnly, texts, onText, canEditLocked }: { template: SheetTemplate; values: Record<string, FieldValue>; onChange?: (key: string, v: FieldValue) => void; readOnly?: boolean; texts?: Record<string, string>; onText?: (id: string, t: string) => void; canEditLocked?: boolean }) {
  const [wiki, setWiki] = useState<string | null>(null);
  const tpl = useMemo(() => normTemplate(template), [template]);   // fichas antigas (grade) são convertidas para px
  const computed = useMemo(() => withComputed(template, values) as Record<string, FieldValue>, [template, values]);
  return (
    <>
      {template.custom ? <CustomSheet html={template.custom.html} css={template.custom.css} values={values} onChange={onChange} readOnly={readOnly} canEditLocked={canEditLocked} /> : <SheetScope css={template.css}><BentoCanvas items={tpl.blocks} sheetStyle={tpl.style} values={computed} onValue={onChange} readOnly={readOnly} onHelp={setWiki} texts={texts} onText={onText} canEditLocked={canEditLocked} /></SheetScope>}
      <WikiDialog pageId={wiki} onClose={() => setWiki(null)} />
    </>
  );
}
