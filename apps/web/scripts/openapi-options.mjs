import ts from "typescript";

export const schemaExportMaxBuffer = 16 * 1024 * 1024;

export const browserSchemaOptions = {
  defaultNonNullable: false,
  transform(schema) {
    if (
      schema.type === "string" &&
      (schema.format === "binary" || schema.contentMediaType === "application/octet-stream")
    ) {
      return ts.factory.createTypeReferenceNode("Blob");
    }
  },
};
