import { publicVisibility } from "./resource-policy.mjs";

const aliases = {
  dsa: ["data structures and algorithms", "data structures algorithms"],
  aiml: ["artificial intelligence and machine learning", "artificial intelligence machine learning"],
  mse: ["mid semester examination", "mid semester exam"],
  see: ["semester end examination", "semester end exam"],
  exam: ["examination", "examinations", "exams"],
};
const pattern = (value) => value.replace(/ /g, "[^\\p{L}\\p{N}]+");
const alternatives = (term) => [term, ...(aliases[term] ?? []), ...(/^\d+$/.test(term) ? ["st", "nd", "rd", "th"].map((suffix) => term + suffix) : [])];
const expression = (term) => `(?:^|[^\\p{L}\\p{N}])(?:${alternatives(term).map(pattern).join("|")})(?:$|[^\\p{L}\\p{N}])`;

export const publicCatalog = { $and: [
  publicVisibility, { published: { $nin: [false, "draft"] } },
  { isPublic: { $ne: false } }, { status: { $ne: "draft" } },
] };

export function textFilter(terms) {
  return { $text: { $search: [...new Set(terms.flatMap(alternatives).flatMap((value) => value.split(" ")))].join(" ") } };
}

export function join(from, localField, as, foreignField = "_id") {
  return [{ $lookup: { from, localField, foreignField, as } }, { $unwind: `$${as}` }];
}

export function optionalJoin(from, localField, as) {
  return [{ $lookup: { from, localField, foreignField: "_id", as } },
    { $unwind: { path: `$${as}`, preserveNullAndEmptyArrays: true } }];
}

export function candidatePipeline(collection, terms, branches = []) {
  if (!terms.length) return [];
  return [
    { $match: textFilter(terms) }, { $project: { _id: 1 } },
    ...branches.map(({ from, stages, match = textFilter(terms) }) => ({
      $unionWith: { coll: from, pipeline: [{ $match: match }, ...stages] },
    })),
    { $group: { _id: "$_id" } },
    ...join(collection, "_id", "record"),
    { $replaceRoot: { newRoot: "$record" } },
  ];
}

export function inverse(from, collection, field, stages = []) {
  return { from, stages: [...stages, ...join(collection, "_id", "child", field), { $project: { _id: "$child._id" } }] };
}

const asString = (input) => ({ $convert: { input, to: "string", onError: "", onNull: "" } });
const combined = (fields) => ({
  $reduce: { input: fields.map((field) => ({
    $cond: [{ $isArray: field }, { $reduce: { input: field, initialValue: "", in: { $concat: ["$$value", " ", asString("$$this")] } } }, asString(field)],
  })), initialValue: "", in: { $concat: ["$$value", " ", "$$this"] } },
});
const matches = (field, regex) => ({ $regexMatch: { input: asString(field), regex, options: "i" } });

export function rankCandidates(query, fields) {
  const { terms } = query;
  const exact = terms.length ? `^\\s*${terms.map((term) => `(?:${alternatives(term).map(pattern).join("|")})`).join("[^\\p{L}\\p{N}]+")}\\s*$` : "";
  return [
    { $set: { searchFields: combined(fields), title: { $ifNull: ["$title", ""] } } },
    ...terms.map((term) => ({ $match: { $expr: matches("$searchFields", expression(term)) } })),
    { $set: { score: exact ? { $add: [
      { $cond: [matches("$title", exact), 100, 0] },
      { $cond: [matches("$subject", exact), 80, 0] },
      ...terms.map((term) => ({ $cond: [matches("$title", expression(term)), 8,
        { $cond: [matches("$subject", expression(term)), 5, 1] }] })),
    ] } : 0 } },
    { $project: { title: 1, subject: 1, description: 1, type: 1, course: 1, semester: 1, exam: 1, published: 1, score: 1 } },
  ];
}
