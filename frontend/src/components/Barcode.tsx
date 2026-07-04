import { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';

export function Barcode({ value, className }: { value: string; className?: string }) {
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!ref.current || !value) return;
    try {
      JsBarcode(ref.current, value, { format: 'EAN13', height: 50, fontSize: 14, margin: 4 });
    } catch {
      // invalid barcode value for the EAN13 format - leave the svg empty
    }
  }, [value]);

  return <svg ref={ref} className={className} />;
}
