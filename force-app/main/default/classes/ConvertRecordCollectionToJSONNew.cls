public class ConvertRecordCollectionToJSONNew {
    @InvocableMethod(label='Convert Record Collection to JSON with Labels New')

    public static List<String> convertToJSONWithLabels(List<List<SObject>> recordCollections) {
        List<String> jsonResults = new List<String>();

        for (List<SObject> records : recordCollections) {

            if (records != null && records.size() > 0) {
                List<Map<String, Object>> recordsWithLabels = new List<Map<String, Object>>();

               // Loop through each record in the collection
                    for (SObject record : records) {
                    Map<String, Object> recordWithLabels = new Map<String, Object>();

                // Include the Record ID for internal use (selection purposes)
                recordWithLabels.put('Id', record.Id); // Pass the Id for internal use
                
                // Only include fields that are populated in this record (from Flow Get Records)
                for (String fieldName : record.getPopulatedFieldsAsMap().keySet()) {
                Object fieldValue = record.get(fieldName); // Get the field value
                Schema.SObjectField field = record.getSObjectType().getDescribe().fields.getMap().get(fieldName);
                String fieldLabel = field.getDescribe().getLabel(); // Get the field label
                
                // Check if the field value is a string, and strip HTML tags if so
                if (fieldValue != null && fieldValue instanceof String) {
                    String strippedValue = ((String) fieldValue).replaceAll('<[^>]+>', ''); // Strip HTML tags
                    recordWithLabels.put(fieldLabel, strippedValue); // Add cleaned value
                } else {
                        recordWithLabels.put(fieldLabel, fieldValue); // Add non-string values as they are
                }
 
            }     

                   // Add the labeled record to the list
                    recordsWithLabels.add(recordWithLabels);

                }
                // Serialize the records with field labels and add to results
                jsonResults.add(JSON.serialize(recordsWithLabels));
             }
            }
            return jsonResults;

    }

}

