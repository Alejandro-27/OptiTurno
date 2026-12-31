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

// Exporta PDF legible: encabezado del negocio + período, resumen y tabla paginada
export const exportarPdf = (
  informe: InformeKpiDTO,
  negocio: string,
  inicio: string,
  fin: string,
): void => {
  const doc = new jsPDF();
  const anchoUtil = doc.internal.pageSize.getWidth() - 28;

  doc.setFontSize(16);
  doc.text(`Informe KPI — ${negocio}`, 14, 18);
  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(
    `Período: ${inicio || "—"} a ${fin || "—"}  ·  Generado: ${new Date().toLocaleDateString("es-CO")}`,
    14,
    25,
  );

  autoTable(doc, {
    startY: 32,
    head: [["Indicador", "Valor"]],
    body: filasResumen(informe),
    theme: "striped",
    headStyles: { fillColor: [79, 70, 229] },
    styles: { fontSize: 10 },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? 32;

  autoTable(doc, {
    startY: finalY + 10,
    head: [CABECERAS_DETALLE],
    body: filasDetalle(informe.turnos),
    theme: "grid",
    headStyles: { fillColor: [79, 70, 229] },
    styles: { fontSize: 8, cellPadding: 2 },
    columnStyles: {
      0: { cellWidth: 20 },
      1: { cellWidth: 24 },
      2: { cellWidth: anchoUtil * 0.24 },
      3: { cellWidth: 22 },
      4: { cellWidth: 24 },
      5: { cellWidth: anchoUtil * 0.22 },
      6: { cellWidth: anchoUtil * 0.22 },
    },
    margin: { left: 14, right: 14 },
  });

  doc.save(`${nombreBase(negocio, inicio, fin)}.pdf`);
};
