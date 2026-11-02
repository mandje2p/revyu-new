import { useParams } from "next/navigation";
import { ProgramWizard } from "@/components/sites/dashboard/program-wizard";

export default function EditProgramPage() {
  const { id } = useParams<{ id: string }>();
  return <ProgramWizard editId={id} />;
}
