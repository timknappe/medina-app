# Medina-app

I've build this project around 2023. With the advancements in AI that we got I tweaked some minor tooling and model choices.

More info about this project and motivation can be found [here](https://timknappe.dev/archive/using-aggregated-health-data).

## Setup Guide

Follow these steps to get the app up and running:

1. Install all packages with `npm expo install`
2. Add your API key
3. Choose your preferred models
4. Start Up your emulator of choice
5. Create a native expo build using `npx expo run:{android|ios}`
6. Check the Privacy Risk section below
7. Enjoy!

## Privacy Risk

You probably shouldn't share your personal data with arbitrary AI providers. This is just a side project and proof-of-concept, not a production-ready product. OpenRouter doesn't guarantee HIPAA compliance.

That said, if you want to keep everything private, feel free to swap out the fetch code for local Ollama routes. That would make it actually usable offline.
