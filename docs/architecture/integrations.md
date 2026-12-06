# Integrations

This document describes the external APIs rmu-mfe-core consumes. It is intended for developers of the project and of the APIs it calls.

## Overview

The remote calls the RMU APIs from the browser, with synchronous REST requests through the gateway. Every request carries the access token of the signed-in user and the `X-RMU-Client` header, which identifies the browser tab. A `401` triggers one silent renewal of the session and one retry. An error response is turned into an error with the `code` and the message of the API, which the pages show translated.

The calls are functions of rmu-react-shared-lib (`src/api/` in that project), one file per resource. This project holds no API client of its own.

## Consumed APIs

| API | Purpose | Owner | Contract |
| --- | --- | --- | --- |
| rmu-api-core | Reads and changes realms, races, cultures, professions, skills, skill categories, traits, effect types and enumerations. Reads fighting styles and maneuver modifiers. Resolves maneuvers, skill difficulties and resistance rolls. | RMU Engine | `docs/apis/provided/rmu-api-core-v1.yaml` of rmu-api-core. |
| rmu-api-attack-tables | Reads the attack, critical and fumble tables. | RMU Engine | Served by rmu-api-attack-tables at `/api-spec`. |
| rmu-api-users | Reads the friends of the user, to share a realm with them. | RMU Engine | Served by rmu-api-users at `/api-spec`. |
| rmu-api-media | Lists and uploads the images chosen for a catalog entry. | RMU Engine | Served by rmu-api-media at `/api-spec`. |

None of these contracts is copied to `docs/apis/consumed/`. The types of the requests and responses are written by hand in rmu-react-shared-lib, not generated from the contracts.
