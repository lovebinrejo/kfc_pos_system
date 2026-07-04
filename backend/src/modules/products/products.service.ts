import { Prisma } from '@prisma/client';
import { prisma } from '../../common/prisma';
import { AppError } from '../../common/errors/AppError';
import { generateEan13Barcode } from '../../common/utils/barcode';
import type { CreateProductInput, UpdateProductInput } from '@pos/shared';

const productInclude = {
  category: true,
  taxGroup: { include: { components: true } },
  variants: true,
  modifierGroups: { include: { modifierGroup: { include: { options: true } } } },
  comboComponents: { include: { componentProduct: true } },
} satisfies Prisma.ProductInclude;

export function listProducts() {
  return prisma.product.findMany({ include: productInclude, orderBy: { name: 'asc' } });
}

export async function getProductByBarcode(barcode: string) {
  const product = await prisma.product.findUnique({ where: { barcode }, include: productInclude });
  if (!product) throw AppError.notFound('No product with this barcode', 'BARCODE_NOT_FOUND');
  return product;
}

async function withUniqueBarcode<T>(attempt: (barcode: string) => Promise<T>): Promise<T> {
  for (let i = 0; i < 5; i++) {
    try {
      return await attempt(generateEan13Barcode());
    } catch (err) {
      const isBarcodeConflict = err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';
      if (!isBarcodeConflict || i === 4) throw err;
    }
  }
  throw AppError.conflict('Could not generate a unique barcode, try again');
}

export async function createProduct(input: CreateProductInput) {
  const existingSku = await prisma.product.findUnique({ where: { sku: input.sku } });
  if (existingSku) throw AppError.conflict('A product with this SKU already exists');

  const create = (barcode: string) =>
    prisma.product.create({
      data: {
        categoryId: input.categoryId,
        sku: input.sku,
        barcode,
        name: input.name,
        description: input.description,
        imageUrl: input.imageUrl,
        basePrice: input.basePrice,
        taxGroupId: input.taxGroupId,
        isCombo: input.isCombo,
        trackInventory: input.trackInventory,
        variants: { create: input.variants },
        modifierGroups: { create: input.modifierGroupIds.map((modifierGroupId) => ({ modifierGroupId })) },
        comboComponents: { create: input.comboComponents },
      },
      include: productInclude,
    });

  return input.barcode ? create(input.barcode) : withUniqueBarcode(create);
}

export async function updateProduct(id: string, input: UpdateProductInput) {
  const product = await prisma.product.findUnique({ where: { id } });
  if (!product) throw AppError.notFound('Product not found');

  return prisma.$transaction(async (tx) => {
    if (input.variants) {
      await tx.productVariant.deleteMany({ where: { productId: id } });
    }
    if (input.modifierGroupIds) {
      await tx.productModifierGroup.deleteMany({ where: { productId: id } });
    }
    if (input.comboComponents) {
      await tx.comboComponent.deleteMany({ where: { comboProductId: id } });
    }

    return tx.product.update({
      where: { id },
      data: {
        categoryId: input.categoryId,
        sku: input.sku,
        barcode: input.barcode,
        name: input.name,
        description: input.description,
        imageUrl: input.imageUrl,
        basePrice: input.basePrice,
        taxGroupId: input.taxGroupId,
        isCombo: input.isCombo,
        trackInventory: input.trackInventory,
        isActive: input.isActive,
        isAvailable: input.isAvailable,
        variants: input.variants ? { create: input.variants } : undefined,
        modifierGroups: input.modifierGroupIds
          ? { create: input.modifierGroupIds.map((modifierGroupId) => ({ modifierGroupId })) }
          : undefined,
        comboComponents: input.comboComponents ? { create: input.comboComponents } : undefined,
      },
      include: productInclude,
    });
  });
}

export async function regenerateBarcode(id: string) {
  const product = await prisma.product.findUnique({ where: { id } });
  if (!product) throw AppError.notFound('Product not found');

  return withUniqueBarcode((barcode) =>
    prisma.product.update({ where: { id }, data: { barcode }, include: productInclude }),
  );
}
