import type {
  EmployerJobInput,
  EmployerJobListFilters,
  UpdateEmployerJobInput,
} from "@/features/employer/application/dto/EmployerJobInput";
import type {
  EmployerJobListingDetails,
  EmployerJobListingPage,
} from "@/features/employer/domain/entities/EmployerJobListing";

export interface EmployerJobRepository {
  list(filters: EmployerJobListFilters): Promise<EmployerJobListingPage>;
  getById(id: number): Promise<EmployerJobListingDetails>;
  create(data: EmployerJobInput): Promise<EmployerJobListingDetails>;
  duplicate(id: number): Promise<EmployerJobListingDetails>;
  update(id: number, data: UpdateEmployerJobInput): Promise<EmployerJobListingDetails>;
  publish(id: number): Promise<EmployerJobListingDetails>;
  close(id: number): Promise<EmployerJobListingDetails>;
  keepOpen(id: number): Promise<EmployerJobListingDetails>;
}
