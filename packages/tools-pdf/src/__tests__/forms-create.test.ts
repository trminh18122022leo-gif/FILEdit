import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { MemoryFileStore } from "@filedit/core";
import { formsCreatePlugin } from "../forms-create";

function makeCtx(store: MemoryFileStore) {
  return {
    signal: new AbortController().signal,
    progress: () => {},
    log: () => {},
    files: store,
    locale: "vi" as const,
  };
}

describe("forms.create — Vietnamese combining diacritics & chained auto-calculate", () => {
  it("supports combining Vietnamese characters in defaultValue and evaluates 2-stage formula chain accurately", async () => {
    const store = new MemoryFileStore();
    const fields = [
      {
        name: "customerName",
        label: "Khách hàng",
        type: "text",
        pageNumber: 1,
        x: 180,
        y: 120,
        width: 280,
        height: 24,
        defaultValue: "Nguyễn Văn Ặ Ữ Ỳ Ẵ Đ đ",
        format: "none",
        required: true,
      },
      {
        name: "qty",
        label: "Số lượng",
        type: "text",
        pageNumber: 1,
        x: 180,
        y: 160,
        width: 120,
        height: 24,
        defaultValue: "3",
        format: "none",
        required: true,
      },
      {
        name: "unitPrice",
        label: "Đơn giá",
        type: "text",
        pageNumber: 1,
        x: 180,
        y: 200,
        width: 140,
        height: 24,
        defaultValue: "349000",
        format: "currency",
        required: true,
      },
      {
        name: "total",
        label: "Thành tiền",
        type: "text",
        pageNumber: 1,
        x: 180,
        y: 240,
        width: 160,
        height: 24,
        format: "currency",
        required: false,
        calc: { op: "product", fields: ["qty", "unitPrice"] },
      },
      {
        name: "shippingFee",
        label: "Phí vận chuyển",
        type: "text",
        pageNumber: 1,
        x: 180,
        y: 280,
        width: 160,
        height: 24,
        defaultValue: "30000",
        format: "currency",
        required: false,
      },
      {
        name: "grandTotal",
        label: "Tổng cộng",
        type: "text",
        pageNumber: 1,
        x: 180,
        y: 320,
        width: 160,
        height: 24,
        format: "currency",
        required: false,
        calc: { op: "sum", fields: ["total", "shippingFee"] },
      },
    ];

    const res = await formsCreatePlugin.run(makeCtx(store), [], {
      title: "Hóa đơn kiểm thử Tiếng Việt — Ặ Ữ Ỳ Ẵ Đ đ",
      fieldsJson: JSON.stringify(fields),
    });
    const outBytes = await store.getBytes(res.outputs[0]!);
    const reloaded = await PDFDocument.load(outBytes);
    const form = reloaded.getForm();

    expect(form.getTextField("customerName").getText()).toBe("Nguyễn Văn Ặ Ữ Ỳ Ẵ Đ đ");
    expect(form.getTextField("total").getText()).toBe("1047000");
    expect(form.getTextField("grandTotal").getText()).toBe("1077000");
  });
});
