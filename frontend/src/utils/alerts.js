import Swal from "sweetalert2";

export const confirmDialog = async ({ title, text, confirmText = "Confirmar", icon = "warning" }) => {
  const r = await Swal.fire({
    title,
    text,
    icon,
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: "Cancelar",
    confirmButtonColor: "#0066CC",
    cancelButtonColor: "#64748B",
    reverseButtons: true,
  });
  return r.isConfirmed;
};

export const confirmAction = confirmDialog;
