import { Router } from "express";
import { authMiddleware } from "../middleware/auth.js";

/** Suggestions d'adresses postales (Google Places Autocomplete, API « New »). */
const router = Router();

type AutocompletePayload = {
  suggestions?: Array<{
    placePrediction?: {
      placeId?: string;
      text?: { text?: string };
      structuredFormat?: { mainText?: { text?: string }; secondaryText?: { text?: string } };
    };
  }>;
};

router.post("/address-autocomplete", authMiddleware, async (req, res) => {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY?.trim();
  if (!apiKey) return res.status(500).json({ error: "Missing GOOGLE_PLACES_API_KEY" });
  const input = typeof req.body?.input === "string" ? req.body.input.trim().slice(0, 200) : "";
  if (input.length < 3) return res.json([]);

  try {
    const response = await fetch("https://places.googleapis.com/v1/places:autocomplete", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": apiKey },
      body: JSON.stringify({
        input,
        languageCode: "fr",
        // Adresses précises (numéro + rue) et bâtiments, pas les villes ni les commerces.
        includedPrimaryTypes: ["street_address", "premise", "subpremise", "route"],
      }),
    });
    if (!response.ok) {
      const detail = await response
        .json()
        .then((body: unknown) => {
            const message = (body as { error?: { message?: unknown } } | null)?.error?.message;
            return typeof message === "string" ? message : null;
          })
        .catch(() => null);
      console.error("❌ address-autocomplete:", response.status, detail);
      return res.status(502).json({ error: `Google Places API error (HTTP ${response.status})` });
    }
    const payload = (await response.json()) as AutocompletePayload;
    const results = (payload.suggestions ?? [])
      .map((suggestion) => suggestion.placePrediction)
      .filter((prediction): prediction is NonNullable<typeof prediction> => Boolean(prediction?.text?.text))
      .map((prediction) => ({
        placeId: prediction.placeId ?? prediction.text!.text!,
        address: prediction.text!.text!,
        main: prediction.structuredFormat?.mainText?.text ?? prediction.text!.text!,
        secondary: prediction.structuredFormat?.secondaryText?.text ?? null,
      }));
    res.json(results);
  } catch (error) {
    console.error("❌ address-autocomplete:", error);
    res.status(502).json({ error: "Recherche d'adresse indisponible" });
  }
});

export default router;
