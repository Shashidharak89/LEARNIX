import { randomUUID } from "node:crypto";
import { ScanCommand, GetCommand, DeleteCommand, UpdateCommand, TransactWriteCommand } from "@aws-sdk/lib-dynamodb";
import { docClient } from "./dynamodb";
import { destroyCloudinaryFile } from "./cloudinaryDelete";

const categories = process.env.DYNAMODB_HELP_CATEGORIES_TABLE || "LearnixHelpCategories";
const records = process.env.DYNAMODB_HELP_TABLE || "LearnixHelp";
async function scan(TableName) {
  let cursor;
  const items = [];
  do {
    const page = await docClient.send(new ScanCommand({TableName, ExclusiveStartKey:cursor}));
    items.push(...page.Items);
    cursor = page.LastEvaluatedKey;
  } while (cursor);
  return items;
}

export async function directory(params) {
  const [groups, entries] = await Promise.all([scan(categories),scan(records)]);
  const categorySample = [...groups];
  for (let i = categorySample.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [categorySample[i], categorySample[j]] = [categorySample[j], categorySample[i]];
  }
  const search = (params.get("search") || "").trim().toLowerCase();
  const selected = (params.get("categories") || "").split(",").filter(Boolean);
  const matches = groups.filter(g => [g.name,g.route,...g.keywords].join(" ").toLowerCase().includes(search));
  const filtered = entries.filter(e => (!selected.length || selected.includes(e.categoryId)) && (!search || matches.some(g => g.id === e.categoryId) || [e.title,e.description,...e.keywords,...(e.steps || []).map(s=>s.description)].join(" ").toLowerCase().includes(search))).sort((a,b)=>b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id));
  const size = Math.min(100,Math.max(1,parseInt(params.get("size")) || 20));
  const page = Math.max(1,parseInt(params.get("page")) || 1);
  return {categories:groups.sort((a,b)=>a.name.localeCompare(b.name)), suggestions:categorySample.slice(0,10), records:filtered.slice((page-1)*size,page*size), total:filtered.length,page,size};
}
function invalid(message) { throw Object.assign(new Error(message),{status:400}); }
export async function saveHelp(method, body) {
  const isCategory = body.kind === "category";
  if (!isCategory && body.kind !== "record") invalid("Choose a category or help record.");
  const TableName = isCategory ? categories : records;
  const id = method === "POST" ? randomUUID() : body.id;
  if (!id) invalid("Missing ID.");
  const old = method === "POST" ? null : (await docClient.send(new GetCommand({TableName,Key:{id},ConsistentRead:true}))).Item;
  if (method !== "POST" && !old) throw Object.assign(new Error("Item no longer exists."),{status:404});
  const now = new Date().toISOString();
  const keywords = [...new Set((body.keywords || []).map(k=>String(k).trim()).filter(Boolean))];
  if (isCategory) {
    if (method === "DELETE") await docClient.send(new DeleteCommand({TableName,Key:{id},ConditionExpression:"recordCount = :zero",ExpressionAttributeValues:{":zero":0}}));
    else {
      const name = String(body.name || "").trim(), route = String(body.route || "").trim();
      if (!name || (route && !/^\/(?!\/)[^\s]*$/.test(route))) invalid("Enter a page name and, if provided, a valid app route beginning with /.");
      await docClient.send(new UpdateCommand({TableName,Key:{id},ConditionExpression:method==="POST"?"attribute_not_exists(id)":"attribute_exists(id)",UpdateExpression:"SET #n=:n,#r=:r,keywords=:k,updatedAt=:t,createdAt=if_not_exists(createdAt,:t),recordCount=if_not_exists(recordCount,:z)",ExpressionAttributeNames:{"#n":"name","#r":"route"},ExpressionAttributeValues:{":n":name,":r":route,":k":keywords,":t":now,":z":0}}));
    }
    return;
  }
  let item;
  if (method !== "DELETE") {
    const title = String(body.title || "").trim();
    const description = String(body.description || "").trim();
    const steps = (body.steps || []).map(s => {
      const step = {description:String(s.description || "").trim()};
      for (const field of ["desktop","phone"]) if (s[field]) {
        if (!/^https:\/\/res\.cloudinary\.com\//.test(s[field])) invalid("Upload a valid screenshot.");
        step[field] = s[field];
        const publicId = String(s[`${field}PublicId`] || "").trim();
        if (publicId) {
          if (!publicId.startsWith("learnix/help/")) invalid("Upload a valid help screenshot.");
          step[`${field}PublicId`] = publicId;
        }
      }
      return step;
    }).filter(step => step.description || step.desktop || step.phone);
    if (!title || !body.categoryId || (!description && !steps.length)) invalid("Add a title, category, and a general description or at least one completed step.");
    const descriptionImage = String(body.descriptionImage || "").trim();
    const descriptionImagePublicId = String(body.descriptionImagePublicId || "").trim();
    if (descriptionImage && !/^https:\/\/res\.cloudinary\.com\//.test(descriptionImage)) invalid("Upload a valid description image.");
    if (descriptionImagePublicId && !descriptionImagePublicId.startsWith("learnix/help/")) invalid("Upload a valid help description image.");
    item = {id,title,categoryId:body.categoryId,keywords,description,steps,createdAt:old?.createdAt || now,updatedAt:now};
    if (descriptionImage) item.descriptionImage = descriptionImage;
    if (descriptionImagePublicId) item.descriptionImagePublicId = descriptionImagePublicId;
    if (Buffer.byteLength(JSON.stringify(item)) > 350000) invalid("This guide exceeds the storage limit. Split it into smaller guides.");
  }
  const guard = old ? {ConditionExpression:"updatedAt = :version",ExpressionAttributeValues:{":version":body.updatedAt || old.updatedAt}} : {ConditionExpression:"attribute_not_exists(id)"};
  const writes = [item ? {Put:{TableName,Item:item,...guard}} : {Delete:{TableName,Key:{id},...guard}}];
  function count(categoryId,delta) {
    writes.push({Update:{TableName:categories,Key:{id:categoryId},ConditionExpression:"attribute_exists(id)",UpdateExpression:"ADD recordCount :delta",ExpressionAttributeValues:{":delta":delta}}});
  }
  if (old?.categoryId !== item?.categoryId) {
    if (old) count(old.categoryId,-1);
    if (item) count(item.categoryId,1);
  }
  await docClient.send(new TransactWriteCommand({TransactItems:writes}));
  if (old) {
    const retainedImages = new Set([
      item?.descriptionImagePublicId,
      ...(item?.steps || []).flatMap(step => [step.desktopPublicId, step.phonePublicId]),
    ].filter(Boolean));
    const removedImages = [
      old.descriptionImagePublicId,
      ...(old.steps || []).flatMap(step => [step.desktopPublicId, step.phonePublicId]),
    ].filter(publicId => publicId && !retainedImages.has(publicId));
    await Promise.all(removedImages.map(publicId => destroyCloudinaryFile(publicId, "image")));
  }
}
