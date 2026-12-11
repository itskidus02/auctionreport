"use client";

import { Button } from "@auctionreport/ui/components/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@auctionreport/ui/components/dialog";
import { Input } from "@auctionreport/ui/components/input";
import { Label } from "@auctionreport/ui/components/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@auctionreport/ui/components/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@auctionreport/ui/components/table";
import { Badge } from "@auctionreport/ui/components/badge";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, LoaderCircle, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { useTRPC } from "@/utils/trpc";

export function ReportsManager({
  canCreate,
  canRead,
  canUpdate,
  canDelete,
}: {
  canCreate: boolean;
  canRead: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}) {
  const trpc = useTRPC();
  const qc = useQueryClient();
  const owners = useQuery({ ...trpc.productOwners.list.queryOptions(), enabled: canRead });
  const batches = useQuery({ ...trpc.batches.list.queryOptions(), enabled: canRead });

  const [productOwnerId, setProductOwnerId] = useState("");
  const [openBatchId, setOpenBatchId] = useState<string | null>(null);
  const [deleteBatchId, setDeleteBatchId] = useState<string | null>(null);

  const filteredBatches =
    batches.data?.filter((b) => !productOwnerId || b.productOwnerId === productOwnerId) ?? [];

  const create = useMutation(trpc.batches.create.mutationOptions({
    onSuccess: () => {
      toast.success("Batch created");
      qc.invalidateQueries({ queryKey: trpc.batches.list.queryKey() });
      setProductOwnerId("");
      setOpenBatchId(null);
    },
    onError: (e) => toast.error(e.message),
  }));
  const upd = useMutation(trpc.batches.update.mutationOptions({
    onSuccess: () => {
      toast.success("Batch updated");
      qc.invalidateQueries({ queryKey: trpc.batches.list.queryKey() });
      setOpenBatchId(null);
    },
    onError: (e) => toast.error(e.message),
  }));
  const del = useMutation(trpc.batches.delete.mutationOptions({
    onSuccess: () => {
      toast.success("Batch deleted");
      qc.invalidateQueries({ queryKey: trpc.batches.list.queryKey() });
      setDeleteBatchId(null);
    },
    onError: (e) => toast.error(e.message),
  }));

  if (!canRead) return <p>Read access required</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-center gap-3">
          <Label>Product Owner</Label>
          <Select value={productOwnerId} onValueChange={(v) => setProductOwnerId(typeof v === "string" ? v : "")}>
            <SelectTrigger className="min-w-[14rem]">
              <SelectValue placeholder="All owners" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All owners</SelectItem>
              {owners.data?.map((o) => (
                <SelectItem key={o.id} value={o.id}>
                  {o.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {canCreate ? (
          <Button onClick={() => setOpenBatchId("new")}>
            <Plus className="size-4" aria-hidden="true" /> New Batch
          </Button>
        ) : null}
      </div>

      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Batch</TableHead>
              <TableHead className="text-center">Bid Type</TableHead>
              <TableHead className="text-right">Total Lots</TableHead>
              <TableHead className="text-right">Revenue</TableHead>
              <TableHead className="text-right">Approved</TableHead>
              <TableHead className="text-right">Rejected</TableHead>
              <TableHead className="text-right">No Bidder</TableHead>
              <TableHead className="text-right">Created</TableHead>
              <TableHead className="text-center w-20">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredBatches.map((b) => (
              <TableRow key={b.id}>
                <TableCell className="font-medium">{b.name}</TableCell>
                <TableCell className="text-center">
                  <Badge variant={b.status === "open" ? "default" : "secondary"}>
                    {b.status === "open" ? "Open" : "Closed"}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">{b.totalLots}</TableCell>
                <TableCell className="text-right">${b.totalRevenue.toFixed(2)}</TableCell>
                <TableCell className="text-right">{b.approvedLots}</TableCell>
                <TableCell className="text-right">{b.rejectedLots}</TableCell>
                <TableCell className="text-right">{b.lotsWithoutBidder}</TableCell>
                <TableCell className="text-right">{b.createdAt.slice(0, 10)}</TableCell>
                <TableCell className="text-center">
                  {canUpdate ? (
                    <Button size="sm" onClick={() => setOpenBatchId(b.id)}>
                      Edit
                    </Button>
                  ) : null}
                  {canDelete ? (
                    <Button size="sm" variant="destructive" onClick={() => setDeleteBatchId(b.id)}>
                      <Trash2 className="size-3" aria-hidden="true" />
                    </Button>
                  ) : null}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Create / Update dialog */}
      {canCreate && openBatchId !== null ? (
        <Dialog open={openBatchId !== null} onOpenChange={(open) => setOpenBatchId(open ? openBatchId : null)}>
          <DialogContent>
            <DialogTitle>{openBatchId === "new" ? "Create Batch" : "Edit Batch"}</DialogTitle>
            <DialogDescription>
              {openBatchId === "new"
                ? "Create a new batch for the selected product owner."
                : `Update batch "${filteredBatches.find((b) => b.id === openBatchId)?.name}".`}
            </DialogDescription>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const form = new FormData(e.currentTarget);
                const batch = filteredBatches.find((b) => b.id === openBatchId);
                if (openBatchId === "new") {
                  create.mutate({
                    productOwnerId: form.get("productOwnerId") as string,
                    name: form.get("name") as string,
                    totalLots: Number(form.get("totalLots")),
                    lotsWithoutBidder: Number(form.get("lotsWithoutBidder")),
                    rejectedLots: Number(form.get("rejectedLots")),
                    approvedLots: Number(form.get("approvedLots")),
                    totalRevenue: Number(form.get("totalRevenue")),
                    status: (form.get("status") as "open" | "closed") ?? "open",
                  });
                } else if (batch && canUpdate) {
                  upd.mutate({
                    id: batch.id,
                    name: form.get("name") as string,
                    status: (form.get("status") as "open" | "closed") ?? batch.status,
                    totalLots: Number(form.get("totalLots")),
                    lotsWithoutBidder: Number(form.get("lotsWithoutBidder")),
                    rejectedLots: Number(form.get("rejectedLots")),
                    approvedLots: Number(form.get("approvedLots")),
                    totalRevenue: Number(form.get("totalRevenue")),
                  });
                }
              }}
              className="grid gap-3 mt-4"
            >
              <Label>Product Owner</Label>
              <Input name="productOwnerId" defaultValue={openBatchId === "new" ? productOwnerId : filteredBatches.find((b) => b.id === openBatchId)?.productOwnerId ?? ""} readOnly />

              <Label>Batch Name</Label>
              <Input name="name" defaultValue={openBatchId === "new" ? "" : filteredBatches.find((b) => b.id === openBatchId)?.name ?? ""} required />

              <Label>Status</Label>
              <select name="status" defaultValue={openBatchId === "new" ? "open" : filteredBatches.find((b) => b.id === openBatchId)?.status ?? "open"}>
                <option value="open">Open</option>
                <option value="closed">Closed</option>
              </select>

              <Label>Total Lots</Label>
              <Input type="number" name="totalLots" defaultValue={openBatchId === "new" ? 0 : filteredBatches.find((b) => b.id === openBatchId)?.totalLots ?? 0} />

              <Label>Lots Without Bidder</Label>
              <Input type="number" name="lotsWithoutBidder" defaultValue={openBatchId === "new" ? 0 : filteredBatches.find((b) => b.id === openBatchId)?.lotsWithoutBidder ?? 0} />

              <Label>Rejected Lots</Label>
              <Input type="number" name="rejectedLots" defaultValue={openBatchId === "new" ? 0 : filteredBatches.find((b) => b.id === openBatchId)?.rejectedLots ?? 0} />

              <Label>Approved Lots</Label>
              <Input type="number" name="approvedLots" defaultValue={openBatchId === "new" ? 0 : filteredBatches.find((b) => b.id === openBatchId)?.approvedLots ?? 0} />

              <Label>Total Revenue</Label>
              <Input type="number" name="totalRevenue" defaultValue={openBatchId === "new" ? 0 : filteredBatches.find((b) => b.id === openBatchId)?.totalRevenue ?? 0} step="0.01" />

              <div className="flex justify-end gap-2 pt-4">
                <Button type="button" variant="outline" onClick={() => setOpenBatchId(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={create.isPending || upd.isPending}>
                  {create.isPending || upd.isPending ? (
                    <LoaderCircle className="size-4 animate-spin" />
                  ) : openBatchId === "new" ? (
                    <Plus className="size-4" aria-hidden="true" />
                  ) : (
                    <ArrowRight className="size-4" aria-hidden="true" />
                  )}
                  {openBatchId === "new" ? "Create Batch" : "Save Changes"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      ) : null}

      {/* Delete confirmation dialog */}
      {deleteBatchId !== null ? (
        <Dialog open={deleteBatchId !== null} onOpenChange={(open) => setDeleteBatchId(open ? deleteBatchId : null)}>
          <DialogContent>
            <DialogTitle>Delete Batch</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this batch? This cannot be undone.
            </DialogDescription>

            <div className="flex justify-end gap-2 pt-4">
              <Button type="button" variant="outline" onClick={() => setDeleteBatchId(null)}>
                Cancel
              </Button>
              <Button type="button" variant="destructive" onClick={() => {
                del.mutate({ id: deleteBatchId });
                setDeleteBatchId(null);
              }} disabled={del.isPending}>
                {del.isPending ? <LoaderCircle className="size-4 animate-spin" /> : <Trash2 className="size-4" aria-hidden="true" />} Delete
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  );
}