import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Plus, Truck } from "lucide-react";
import { AirportPicker } from "@/components/site/AirportPicker";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { airportLabel, type Airport } from "@/lib/airport-catalog";
import { fmtDate } from "@/lib/site";

export const Route = createFileRoute("/_authenticated/admin/commandes")({ component: Orders });

const sel = "flex h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm";

function Orders() {
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [newOpen, setNewOpen] = useState(false);
  const [shipFor, setShipFor] = useState<{ id: string; order_number: string } | null>(null);
  const [shipmentMode, setShipmentMode] = useState<"air" | "sea">("air");
  const [originAirport, setOriginAirport] = useState<Airport | null>(null);
  const [destinationAirport, setDestinationAirport] = useState<Airport | null>(null);
  const clients = useQuery({
    queryKey: ["clients"],
    queryFn: async () =>
      (
        await supabase
          .from("profiles")
          .select("id, full_name, email, phone")
          .order("created_at", { ascending: false })
      ).data ?? [],
  });
  const orders = useQuery({
    queryKey: ["admin-orders"],
    queryFn: async () =>
      (
        await supabase
          .from("orders")
          .select("*, profiles(full_name, email), shipments(id)")
          .order("created_at", { ascending: false })
      ).data ?? [],
  });

  async function createOrder(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const client_id = String(f.get("client"));
    if (!client_id) {
      toast.error("Choisissez un client");
      return;
    }
    const { error } = await supabase.from("orders").insert({
      client_id,
      agent_id: user.id,
      description: String(f.get("description")),
      total_amount: Number(f.get("total") || 0),
      currency: String(f.get("currency")),
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Commande créée");
    setNewOpen(false);
    qc.invalidateQueries({ queryKey: ["admin-orders"] });
  }

  async function createShipment(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!shipFor) return;
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "").trim() || null;
    const mode = shipmentMode;
    let origin = v("origin") ?? "Guangzhou, Chine";
    let destination = v("destination") ?? "Douala, Cameroun";
    let originLatitude: number | null = null;
    let originLongitude: number | null = null;
    let destinationLatitude: number | null = null;
    let destinationLongitude: number | null = null;

    if (mode === "air") {
      if (!originAirport || !destinationAirport) {
        toast.error("Choisissez un pays et un aéroport pour le départ et l’arrivée.");
        return;
      }
      origin = airportLabel(originAirport);
      destination = airportLabel(destinationAirport);
      originLatitude = originAirport.latitude;
      originLongitude = originAirport.longitude;
      destinationLatitude = destinationAirport.latitude;
      destinationLongitude = destinationAirport.longitude;
    } else {
      const readPair = (latKey: string, lonKey: string): [number, number] | null | undefined => {
        const latText = String(f.get(latKey) ?? "").trim();
        const lonText = String(f.get(lonKey) ?? "").trim();
        if (!latText && !lonText) return null;
        const lat = Number(latText);
        const lon = Number(lonText);
        if (
          !latText ||
          !lonText ||
          !Number.isFinite(lat) ||
          !Number.isFinite(lon) ||
          lat < -90 ||
          lat > 90 ||
          lon < -180 ||
          lon > 180
        ) {
          return undefined;
        }
        return [lat, lon];
      };
      const originPair = readPair("origin_latitude", "origin_longitude");
      const destinationPair = readPair("destination_latitude", "destination_longitude");
      if (originPair === undefined || destinationPair === undefined) {
        toast.error(
          "Saisissez une latitude et une longitude valides pour chaque port, ou laissez les deux champs vides.",
        );
        return;
      }
      [originLatitude, originLongitude] = originPair ?? [null, null];
      [destinationLatitude, destinationLongitude] = destinationPair ?? [null, null];
    }
    const { data, error } = await supabase
      .from("shipments")
      .insert({
        order_id: shipFor.id,
        client_id: user.id /* replaced server-side by the order's client */,
        mode,
        origin,
        destination,
        origin_latitude: originLatitude,
        origin_longitude: originLongitude,
        destination_latitude: destinationLatitude,
        destination_longitude: destinationLongitude,
        carrier: v("carrier"),
        awb: v("awb"),
        bl: v("bl"),
        booking: v("booking"),
        container: v("container"),
        eta: v("eta"),
        weight_kg: v("weight") ? Number(v("weight")) : null,
        volume_cbm: v("cbm") ? Number(v("cbm")) : null,
        packages: v("packages") ? Number(v("packages")) : null,
        status: mode === "air" ? "Colis annoncé" : "Colis reçu en Chine",
      })
      .select("id, tracking_code")
      .single();
    if (error) {
      toast.error(error.message);
      return;
    }
    await supabase.from("shipment_events").insert({
      shipment_id: data.id,
      status: mode === "air" ? "Colis annoncé" : "Colis reçu en Chine",
      public_note: "Expédition créée.",
    });
    toast.success(`Code de suivi généré : ${data.tracking_code}`);
    setShipFor(null);
    navigate({ to: "/admin/expeditions/$id", params: { id: data.id } });
  }

  return (
    <>
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">Gestion des commandes</h2>
        <Button variant="hero" onClick={() => setNewOpen(true)}>
          <Plus /> Créer une nouvelle commande
        </Button>
      </div>
      <div className="mt-4 space-y-3">
        {orders.data?.length === 0 && (
          <p className="text-sm text-muted-foreground">Aucune commande.</p>
        )}
        {orders.data?.map((o) => (
          <div
            key={o.id}
            className="glass flex flex-wrap items-center justify-between gap-3 rounded-3xl p-5"
          >
            <div>
              <p className="font-display font-bold">{o.order_number}</p>
              <p className="text-sm text-muted-foreground">
                {o.profiles?.full_name || o.profiles?.email} · {fmtDate(o.created_at)}
              </p>
              {o.description && <p className="mt-1 text-sm">{o.description}</p>}
            </div>
            <div className="flex items-center gap-3">
              <span className="text-sm">
                {Number(o.total_amount).toLocaleString("fr-FR")} {o.currency}
              </span>
              <span className="rounded-full bg-secondary px-2.5 py-1 text-xs">
                {o.shipments?.length ?? 0} expédition(s)
              </span>
              <Button
                size="sm"
                variant="gold"
                onClick={() => {
                  setShipmentMode("air");
                  setOriginAirport(null);
                  setDestinationAirport(null);
                  setShipFor(o);
                }}
              >
                <Truck /> Créer une expédition
              </Button>
            </div>
          </div>
        ))}
      </div>

      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nouvelle commande</DialogTitle>
          </DialogHeader>
          <form onSubmit={createOrder} className="space-y-4">
            <div>
              <Label>Client</Label>
              <select name="client" className={sel} required defaultValue="">
                <option value="" disabled>
                  Choisir un client…
                </option>
                {clients.data?.map((c) => (
                  <option key={c.id} value={c.id} className="bg-card">
                    {c.full_name || "Sans nom"} — {c.email}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-muted-foreground">
                Le client doit d'abord avoir créé son compte.
              </p>
            </div>
            <div>
              <Label>Articles / description</Label>
              <Textarea name="description" required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Montant total</Label>
                <Input name="total" type="number" step="0.01" />
              </div>
              <div>
                <Label>Devise</Label>
                <select name="currency" className={sel}>
                  <option value="XAF">FCFA</option>
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                </select>
              </div>
            </div>
            <Button type="submit" variant="hero" className="w-full">
              Enregistrer
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!shipFor} onOpenChange={(o) => !o && setShipFor(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Expédition pour {shipFor?.order_number}</DialogTitle>
          </DialogHeader>
          <form onSubmit={createShipment} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="col-span-1 sm:col-span-2">
              <Label>Mode</Label>
              <select
                name="mode"
                className={sel}
                value={shipmentMode}
                onChange={(event) => {
                  const nextMode = event.target.value as "air" | "sea";
                  setShipmentMode(nextMode);
                  setOriginAirport(null);
                  setDestinationAirport(null);
                }}
              >
                <option value="air">Aérien</option>
                <option value="sea">Maritime</option>
              </select>
            </div>
            {shipmentMode === "air" ? (
              <>
                <div className="col-span-1 rounded-xl bg-secondary/50 p-3 text-xs text-muted-foreground sm:col-span-2">
                  Choisissez le pays puis recherchez un aéroport. Ses coordonnées enregistrées
                  seront automatiquement placées aux extrémités de la carte; elles ne représentent
                  pas le suivi GPS du colis.
                </div>
                <div className="min-w-0">
                  <AirportPicker label="Départ" value={originAirport} onChange={setOriginAirport} />
                </div>
                <div className="min-w-0">
                  <AirportPicker
                    label="Arrivée"
                    value={destinationAirport}
                    onChange={setDestinationAirport}
                  />
                </div>
              </>
            ) : (
              <>
                <div>
                  <Label>Départ / port</Label>
                  <Input name="origin" placeholder="Nom du port et pays" />
                </div>
                <div>
                  <Label>Arrivée / port</Label>
                  <Input name="destination" placeholder="Nom du port et pays" />
                </div>
                <div>
                  <Label>Latitude du port de départ (facultatif)</Label>
                  <Input name="origin_latitude" type="number" step="any" min="-90" max="90" />
                </div>
                <div>
                  <Label>Longitude du port de départ (facultatif)</Label>
                  <Input name="origin_longitude" type="number" step="any" min="-180" max="180" />
                </div>
                <div>
                  <Label>Latitude du port d’arrivée (facultatif)</Label>
                  <Input name="destination_latitude" type="number" step="any" min="-90" max="90" />
                </div>
                <div>
                  <Label>Longitude du port d’arrivée (facultatif)</Label>
                  <Input
                    name="destination_longitude"
                    type="number"
                    step="any"
                    min="-180"
                    max="180"
                  />
                </div>
                <p className="col-span-1 text-xs text-muted-foreground sm:col-span-2">
                  Les coordonnées des ports sont à saisir uniquement si elles sont vérifiées. La
                  ligne maritime affichée reste indicative et ne décrit pas le trajet réel du
                  navire.
                </p>
              </>
            )}
            <div>
              <Label>Transporteur</Label>
              <Input name="carrier" />
            </div>
            <div>
              <Label>Arrivée estimée</Label>
              <Input name="eta" type="date" />
            </div>
            <div>
              <Label>AWB</Label>
              <Input name="awb" />
            </div>
            <div>
              <Label>BL</Label>
              <Input name="bl" />
            </div>
            <div>
              <Label>Booking</Label>
              <Input name="booking" />
            </div>
            <div>
              <Label>Conteneur</Label>
              <Input name="container" />
            </div>
            <div>
              <Label>Poids (kg)</Label>
              <Input name="weight" type="number" step="0.01" />
            </div>
            <div>
              <Label>Volume (CBM)</Label>
              <Input name="cbm" type="number" step="0.001" />
            </div>
            <div>
              <Label>Colis</Label>
              <Input name="packages" type="number" />
            </div>
            <Button type="submit" variant="hero" className="col-span-1 mt-2 sm:col-span-2">
              Créer et générer le code
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
