import type { Status } from './rules';
import { STATUS } from './words';

export const StatusChip = ({ status }: { status: Status }) => (
  <span className="chip" data-status={status}>
    {STATUS[status]}
  </span>
);
