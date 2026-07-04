import { useState } from 'react';
import { Button } from '@/components/ui/button';
import type { ProductOption } from './types';

export function VariantPickerDialog({
  product,
  onConfirm,
}: {
  product: ProductOption;
  onConfirm: (variantId: string | undefined, modifierOptionIds: string[]) => void;
}) {
  const [variantId, setVariantId] = useState<string | undefined>(product.variants[0]?.id);
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string[]>>({});

  const toggleOption = (groupId: string, optionId: string, maxSelect: number) => {
    setSelectedOptions((prev) => {
      const current = prev[groupId] ?? [];
      if (current.includes(optionId)) {
        return { ...prev, [groupId]: current.filter((id) => id !== optionId) };
      }
      const next = maxSelect === 1 ? [optionId] : [...current, optionId].slice(-maxSelect);
      return { ...prev, [groupId]: next };
    });
  };

  const missingRequired = product.modifierGroups.some(
    ({ modifierGroup }) => modifierGroup.isRequired && (selectedOptions[modifierGroup.id]?.length ?? 0) < modifierGroup.minSelect,
  );

  return (
    <div className="space-y-4">
      {product.variants.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-sm font-medium">Size</p>
          <div className="flex flex-wrap gap-2">
            {product.variants.map((v) => (
              <Button key={v.id} size="sm" variant={variantId === v.id ? 'default' : 'outline'} onClick={() => setVariantId(v.id)}>
                {v.name} {Number(v.priceDelta) !== 0 && `(+${Number(v.priceDelta).toFixed(2)})`}
              </Button>
            ))}
          </div>
        </div>
      )}

      {product.modifierGroups.map(({ modifierGroup }) => (
        <div key={modifierGroup.id} className="space-y-1.5">
          <p className="text-sm font-medium">
            {modifierGroup.name} {modifierGroup.isRequired && <span className="text-destructive">*</span>}
          </p>
          <div className="flex flex-wrap gap-2">
            {modifierGroup.options.map((opt) => {
              const isSelected = (selectedOptions[modifierGroup.id] ?? []).includes(opt.id);
              return (
                <Button
                  key={opt.id}
                  size="sm"
                  variant={isSelected ? 'default' : 'outline'}
                  onClick={() => toggleOption(modifierGroup.id, opt.id, modifierGroup.maxSelect)}
                >
                  {opt.name} {Number(opt.priceDelta) !== 0 && `(+${Number(opt.priceDelta).toFixed(2)})`}
                </Button>
              );
            })}
          </div>
        </div>
      ))}

      <Button
        className="w-full"
        disabled={missingRequired}
        onClick={() => onConfirm(variantId, Object.values(selectedOptions).flat())}
      >
        Add to cart
      </Button>
    </div>
  );
}
