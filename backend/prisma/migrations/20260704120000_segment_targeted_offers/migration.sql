-- Segment-targeted offers: a Discount can be scoped to a Segment's members.
ALTER TABLE "Discount" ADD COLUMN "segmentId" TEXT;
ALTER TABLE "Discount" ADD CONSTRAINT "Discount_segmentId_fkey" FOREIGN KEY ("segmentId") REFERENCES "Segment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Upgrade Campaign.linkedDiscountId from a plain field to a real FK.
ALTER TABLE "Campaign" ADD CONSTRAINT "Campaign_linkedDiscountId_fkey" FOREIGN KEY ("linkedDiscountId") REFERENCES "Discount"("id") ON DELETE SET NULL ON UPDATE CASCADE;
