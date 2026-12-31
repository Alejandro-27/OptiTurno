import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { InformeKpiDTO, InformeTurnoDTO } from "../api/informes.api";

const ETIQUETA_ESTADO: Record<string, string> = {
  confirmado: "Confirmado",
  pendiente_pago: "Pendiente de pago",
  cancelado: "Cancelado",
  completado: "Completado",
  no_asistio: "No asistió",
  reagendado: "Reagendado",
  pendiente_reagendamiento: "Pendiente de reagendar",
};

const formatearMoneda = (n: number): string => `$${n.toLocaleString("es-CO")}`;

const filasDetalle = (turnos: InformeTurnoDTO[]) =>
  turnos.map((t) => [
    t.fecha,
    `${t.hora_inicio} - ${t.hora_fin}`,
    t.servicio,
    formatearMoneda(t.precio),
    ETIQUETA_ESTADO[t.estado] || t.estado,
    t.cliente,
    t.profesional,
  ]);

const CABECERAS_DETALLE = [
  "Fecha",
  "Horario",
  "Servicio",
  "Precio",
  "Estado",
  "Cliente",
  "Profesional",
];

const filasResumen = (informe: InformeKpiDTO) => [
  [
    "Ventas totales (completados)",
    formatearMoneda(informe.resumen.ventasTotales),
  ],
  ["Asistencias / completados", String(informe.resumen.completados)],
  ["Cancelaciones", String(informe.resumen.cancelados)],
  ["No asistencias", String(informe.resumen.noAsistencias)],
  ["Total de reservas", String(informe.resumen.totalReservas)],
  ["Ticket promedio", formatearMoneda(informe.resumen.ticketPromedio)],
];

// Genera el nombre de archivo base del informe
const nombreBase = (negocio: string, inicio: string, fin: string): string => {
  const slug = negocio
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  return `${slug || "informe"}-${inicio || "sin"}-a-${fin || "sin"}`;
};

// Exporta XLSX con hojas "Resumen KPI" y "Detalle de Turnos"
export const exportarXlsx = (
  informe: InformeKpiDTO,
  negocio: string,
  inicio: string,
  fin: string,
): void => {
  const libro = XLSX.utils.book_new();

  const hojaResumen = XLSX.utils.aoa_to_sheet([
    [`Informe KPI — ${negocio}`],
    [`Período: ${inicio || "—"} a ${fin || "—"}`],
    [],
    ...filasResumen(informe),
  ]);
  hojaResumen["!cols"] = [{ wch: 34 }, { wch: 22 }];
  XLSX.utils.book_append_sheet(libro, hojaResumen, "Resumen KPI");

  const hojaDetalle = XLSX.utils.aoa_to_sheet([
    CABECERAS_DETALLE,
    ...filasDetalle(informe.turnos),
  ]);
  hojaDetalle["!cols"] = CABECERAS_DETALLE.map(() => ({ wch: 18 }));
  XLSX.utils.book_append_sheet(libro, hojaDetalle, "Detalle de Turnos");

  XLSX.writeFile(libro, `${nombreBase(negocio, inicio, fin)}.xlsx`);
};

// Exporta PDF legible en A4 horizontal: encabezado del negocio + período,
// resumen KPI compacto, tabla detallada que ocupa exactamente el ancho útil
// y numeración "Página X de Y" al pie.
export const exportarPdf = (
  informe: InformeKpiDTO,
  negocio: string,
  inicio: string,
  fin: string,
): void => {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });
  const MARGEN = 14;
  const anchoPagina = doc.internal.pageSize.getWidth(); // 297mm
  const altoPagina = doc.internal.pageSize.getHeight();
  const anchoUtil = anchoPagina - MARGEN * 2; // 269mm

  doc.setFontSize(16);
  doc.text(`Informe KPI — ${negocio}`, MARGEN, 18);
  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(
    `Período: ${inicio || "—"} a ${fin || "—"}  ·  Generado: ${new Date().toLocaleDateString("es-CO")}`,
    MARGEN,
    25,
  );

  // Resumen KPI compacto (no se estira a todo el ancho; Valor a la derecha)
  autoTable(doc, {
    startY: 32,
    head: [["Indicador", "Valor"]],
    body: filasResumen(informe),
    theme: "striped",
    headStyles: { fillColor: [79, 70, 229] },
    styles: { fontSize: 10, cellPadding: 2.5 },
    tableWidth: 130,
    columnStyles: {
      0: { cellWidth: 88 },
      1: { cellWidth: 42, halign: "right" },
    },
    margin: { left: MARGEN, right: MARGEN },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? 32;

  // Columnas proporcionales que suman EXACTAMENTE el ancho útil (269mm):
  // 22+28+57+26+30+56 = 219; Profesional absorbe el resto para no truncar.
  const anchoFijas = 22 + 28 + 57 + 26 + 30 + 56;
  autoTable(doc, {
    startY: finalY + 8,
    head: [CABECERAS_DETALLE],
    body: filasDetalle(informe.turnos),
    theme: "grid",
    headStyles: { fillColor: [79, 70, 229] },
    styles: {
      fontSize: 8.5,
      cellPadding: 2,
      overflow: "linebreak",
      valign: "middle",
    },
    columnStyles: {
      0: { cellWidth: 22 }, // Fecha
      1: { cellWidth: 28, halign: "center" }, // Horario
      2: { cellWidth: 57 }, // Servicio
      3: { cellWidth: 26, halign: "right" }, // Precio
      4: { cellWidth: 30, halign: "center" }, // Estado
      5: { cellWidth: 56 }, // Cliente
      6: { cellWidth: anchoUtil - anchoFijas }, // Profesional (resto exacto)
    },
    margin: { left: MARGEN, right: MARGEN },
  });

  // Numeración de página al pie: "Página X de Y"
  const totalPaginas = doc.getNumberOfPages();
  for (let i = 1; i <= totalPaginas; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(120);
    doc.text(
      `Página ${i} de ${totalPaginas}`,
      anchoPagina - MARGEN,
      altoPagina - 8,
      {
        align: "right",
      },
    );
  }

  doc.save(`${nombreBase(negocio, inicio, fin)}.pdf`);
};
